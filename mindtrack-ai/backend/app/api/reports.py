"""Reports API routes — generate, list, get session reports."""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, desc, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.db.models import User, Session as SessionModel, AnalysisReading, Report
from app.api.auth import get_current_user
from app.schemas.analysis import ReportResponse, ReportListResponse

router = APIRouter(prefix="/reports", tags=["Reports"])


def _get_recommendations(avg_stress: float, peak_stress: float) -> List[str]:
    """Generate clinical recommendations based on stress metrics."""
    recs: List[str] = []
    if avg_stress < 30:
        recs.append("Your overall stress levels are within a healthy range. Continue with your current routines.")
        recs.append("Consider maintaining regular mindfulness or relaxation practices as preventive care.")
    elif avg_stress < 50:
        recs.append("Mild to moderate stress detected. Incorporate daily relaxation techniques such as deep breathing or progressive muscle relaxation.")
        recs.append("Ensure adequate sleep (7-9 hours) and regular physical activity.")
        recs.append("Consider journaling to track stress triggers and patterns.")
    elif avg_stress < 70:
        recs.append("Moderate to high stress levels observed. We recommend scheduling regular breaks and practicing stress-reduction techniques.")
        recs.append("Consider speaking with a mental health professional for personalized coping strategies.")
        recs.append("Engage in activities that promote emotional regulation: exercise, creative outlets, or social connection.")
        recs.append("Monitor sleep quality and establish a consistent wind-down routine.")
    else:
        recs.append("⚠️ High stress levels detected consistently throughout the session.")
        recs.append("Strongly recommend consulting with a licensed mental health professional.")
        recs.append("Implement immediate stress-reduction: box breathing (4-4-4-4), grounding exercises (5-4-3-2-1 technique).")
        recs.append("Prioritize self-care: adequate sleep, nutrition, hydration, and social support.")
        recs.append("Consider limiting exposure to known stressors where possible.")

    if peak_stress > 80:
        recs.append("Peak stress exceeded 80 during the session — evaluate specific triggers during those moments.")

    return recs


def _generate_summary(avg_stress: float, peak_stress: float, total_readings: int, duration: int) -> str:
    """Generate a clinical summary paragraph."""
    duration_min = duration // 60
    duration_sec = duration % 60

    if avg_stress < 30:
        level = "minimal"
    elif avg_stress < 50:
        level = "mild"
    elif avg_stress < 70:
        level = "moderate"
    else:
        level = "significant"

    return (
        f"Session Analysis Summary: Over a {duration_min}m {duration_sec}s session with "
        f"{total_readings} data points, the subject exhibited {level} stress levels "
        f"(average: {avg_stress:.1f}/100, peak: {peak_stress:.1f}/100). "
        f"The multi-modal analysis combined facial expression recognition (ViT), "
        f"voice stress analysis (Spectrogram CNN + MFCC), and temporal pattern "
        f"detection (Mamba SSM) to provide a comprehensive assessment. "
        f"{'Immediate attention may be warranted.' if avg_stress >= 70 else 'Regular monitoring is recommended.'}"
    )


@router.post("/generate/{session_id}", response_model=ReportResponse)
async def generate_report(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ReportResponse:
    """Generate a comprehensive report for a completed session."""
    # Fetch session
    result = await db.execute(
        select(SessionModel).where(
            SessionModel.id == session_id,
            SessionModel.user_id == current_user.id,
        )
    )
    session = result.scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    # Fetch all readings
    readings_result = await db.execute(
        select(AnalysisReading)
        .where(AnalysisReading.session_id == session_id)
        .order_by(AnalysisReading.timestamp)
    )
    readings = readings_result.scalars().all()

    # Compute metrics
    if readings:
        stresses = [r.stress for r in readings]
        avg_stress = sum(stresses) / len(stresses)
        peak_stress = max(stresses)
    else:
        avg_stress = 0.0
        peak_stress = 0.0

    duration = session.duration_seconds or 0
    total_readings = len(readings)

    summary = _generate_summary(avg_stress, peak_stress, total_readings, duration)
    recommendations = _get_recommendations(avg_stress, peak_stress)

    # Check for existing report
    existing_result = await db.execute(
        select(Report).where(Report.session_id == session_id, Report.user_id == current_user.id)
    )
    report = existing_result.scalar_one_or_none()

    if report:
        report.summary_text = summary
        report.peak_stress = round(peak_stress, 2)
        report.avg_stress = round(avg_stress, 2)
        report.recommendations_json = recommendations
    else:
        report = Report(
            session_id=session_id,
            user_id=current_user.id,
            summary_text=summary,
            peak_stress=round(peak_stress, 2),
            avg_stress=round(avg_stress, 2),
            recommendations_json=recommendations,
        )
        db.add(report)

    await db.flush()

    reading_dicts = []
    for r in readings:
        reading_dicts.append({
            "stress": r.stress,
            "anxiety": r.anxiety,
            "stability": r.stability,
            "depression_risk": r.depression_risk,
            "overall_risk": r.overall_risk,
            "emotions": r.emotions_json or {},
            "voice_freq": r.voice_freq or 0,
            "voice_amplitude": r.voice_amplitude or 0,
            "micro_expression_pct": 0,
            "confidence": r.confidence or 0,
            "model_rank": 1,
            "alerts": r.alerts_json or [],
        })

    return ReportResponse(
        id=report.id,
        session_id=report.session_id,
        user_id=report.user_id,
        generated_at=report.generated_at.isoformat() if report.generated_at else "",
        summary_text=report.summary_text,
        peak_stress=report.peak_stress,
        avg_stress=report.avg_stress,
        recommendations=report.recommendations_json or [],
        readings=reading_dicts,
    )


@router.get("/", response_model=ReportListResponse)
async def list_reports(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ReportListResponse:
    """List all reports for the current user."""
    result = await db.execute(
        select(Report)
        .where(Report.user_id == current_user.id)
        .order_by(desc(Report.generated_at))
    )
    reports = result.scalars().all()

    return ReportListResponse(
        reports=[
            ReportResponse(
                id=r.id,
                session_id=r.session_id,
                user_id=r.user_id,
                generated_at=r.generated_at.isoformat() if r.generated_at else "",
                summary_text=r.summary_text,
                peak_stress=r.peak_stress,
                avg_stress=r.avg_stress,
                recommendations=r.recommendations_json or [],
            )
            for r in reports
        ],
        total=len(reports),
    )


@router.get("/{report_id}", response_model=ReportResponse)
async def get_report(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ReportResponse:
    """Get a specific report by ID."""
    result = await db.execute(
        select(Report).where(Report.id == report_id, Report.user_id == current_user.id)
    )
    report = result.scalar_one_or_none()
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    # Fetch readings for this report's session
    readings_result = await db.execute(
        select(AnalysisReading)
        .where(AnalysisReading.session_id == report.session_id)
        .order_by(AnalysisReading.timestamp)
    )
    readings = readings_result.scalars().all()

    reading_dicts = []
    for r in readings:
        reading_dicts.append({
            "stress": r.stress,
            "anxiety": r.anxiety,
            "stability": r.stability,
            "depression_risk": r.depression_risk,
            "overall_risk": r.overall_risk,
            "emotions": r.emotions_json or {},
            "voice_freq": r.voice_freq or 0,
            "voice_amplitude": r.voice_amplitude or 0,
            "micro_expression_pct": 0,
            "confidence": r.confidence or 0,
            "model_rank": 1,
            "alerts": r.alerts_json or [],
        })

    return ReportResponse(
        id=report.id,
        session_id=report.session_id,
        user_id=report.user_id,
        generated_at=report.generated_at.isoformat() if report.generated_at else "",
        summary_text=report.summary_text,
        peak_stress=report.peak_stress,
        avg_stress=report.avg_stress,
        recommendations=report.recommendations_json or [],
        readings=reading_dicts,
    )


@router.delete("/{report_id}")
async def delete_report(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Delete a report."""
    result = await db.execute(
        select(Report).where(Report.id == report_id, Report.user_id == current_user.id)
    )
    report = result.scalar_one_or_none()
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    await db.delete(report)
    await db.flush()
    return {"message": "Report deleted successfully"}
