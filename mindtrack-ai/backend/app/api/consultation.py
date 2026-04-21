"""Consultation API routes — one-on-one patient consultation system.

Provides REST endpoints for starting/ending consultations, retrieving history,
and a WebSocket endpoint for real-time analysis + AI conversation.
"""

from __future__ import annotations

import json
import logging
import random
import re
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

import numpy as np
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import async_session_factory, get_db
from app.core.security import decode_token
from app.core.websocket import manager
from app.db.models import (
    AssessmentResult,
    Consultation,
    ConsultationMessage,
    User,
)
from app.api.auth import get_current_user
from app.schemas.consultation import (
    AssessmentResultResponse,
    ConsultationEndResponse,
    ConsultationHistoryResponse,
    ConsultationListResponse,
    ConsultationMessageResponse,
    ConsultationStartRequest,
    ConsultationStartResponse,
    ConsultationSummaryResponse,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/consultation", tags=["Consultation"])
settings = get_settings()


# ---------------------------------------------------------------------------
# PHQ-9 + GAD-7 Assessment Questions
# ---------------------------------------------------------------------------

ASSESSMENT_QUESTIONS: List[Dict] = [
    # PHQ-9 (Q1-Q9)
    {"index": 1, "category": "PHQ-9", "text": "Little interest or pleasure in doing things?"},
    {"index": 2, "category": "PHQ-9", "text": "Feeling down, depressed, or hopeless?"},
    {"index": 3, "category": "PHQ-9", "text": "Trouble falling or staying asleep, or sleeping too much?"},
    {"index": 4, "category": "PHQ-9", "text": "Feeling tired or having little energy?"},
    {"index": 5, "category": "PHQ-9", "text": "Poor appetite or overeating?"},
    {"index": 6, "category": "PHQ-9", "text": "Feeling bad about yourself — or that you are a failure or have let yourself or your family down?"},
    {"index": 7, "category": "PHQ-9", "text": "Trouble concentrating on things, such as reading the newspaper or watching television?"},
    {"index": 8, "category": "PHQ-9", "text": "Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual?"},
    {"index": 9, "category": "PHQ-9", "text": "Thoughts that you would be better off dead, or of hurting yourself?"},
    # GAD-7 (Q10-Q16)
    {"index": 10, "category": "GAD-7", "text": "Feeling nervous, anxious, or on edge?"},
    {"index": 11, "category": "GAD-7", "text": "Not being able to stop or control worrying?"},
    {"index": 12, "category": "GAD-7", "text": "Worrying too much about different things?"},
    {"index": 13, "category": "GAD-7", "text": "Trouble relaxing?"},
    {"index": 14, "category": "GAD-7", "text": "Being so restless that it is hard to sit still?"},
    {"index": 15, "category": "GAD-7", "text": "Becoming easily annoyed or irritable?"},
    {"index": 16, "category": "GAD-7", "text": "Feeling afraid, as if something awful might happen?"},
    # Safety question (Q17)
    {"index": 17, "category": "Safety", "text": "Have you had any thoughts of self-harm or harming others?"},
]

ANSWER_OPTIONS = [
    {"value": 0, "label": "Not at all"},
    {"value": 1, "label": "Several days"},
    {"value": 2, "label": "More than half the days"},
    {"value": 3, "label": "Nearly every day"},
]


# ---------------------------------------------------------------------------
# AI Response Engine
# ---------------------------------------------------------------------------

STRESS_KEYWORDS = {
    "high_risk": ["suicide", "kill myself", "end it all", "self-harm", "hurt myself", "better off dead"],
    "distress": ["can't sleep", "panic", "hopeless", "scared", "overwhelmed",
                 "crying", "alone", "no one cares", "anxious", "depressed",
                 "worthless", "give up", "can't cope", "breaking down"],
    "moderate": ["stressed", "worried", "nervous", "tired", "exhausted",
                 "frustrated", "angry", "sad", "lonely", "pressure"],
}

EMPATHETIC_RESPONSES = {
    "high_risk": [
        "I hear you, and I want you to know that your life matters. If you're in immediate danger, "
        "please reach out to the National Suicide Prevention Lifeline at 988, or text HOME to 741741. "
        "You don't have to face this alone.",
        "Thank you for sharing something so difficult. Your safety is the most important thing right now. "
        "Please consider reaching out to a crisis counselor — call 988 or visit https://www.iasp.info for help.",
    ],
    "distress": [
        "I can sense you're going through a really difficult time. Thank you for being open with me. "
        "Let's work through this together — would you like to try a grounding exercise?",
        "That sounds incredibly challenging. It's okay to feel this way. "
        "Let me suggest a breathing exercise: breathe in for 4 counts, hold for 4, out for 4.",
        "I'm here with you. What you're feeling is valid. "
        "Would it help to talk about what's been weighing on you most?",
        "It takes courage to share these feelings. Let's take a moment — "
        "try the 5-4-3-2-1 grounding technique: name 5 things you see, 4 you can touch...",
    ],
    "moderate": [
        "I understand that can be stressful. Let's explore what might help you manage these feelings.",
        "Thank you for sharing. It sounds like you've been carrying a lot. "
        "What strategies have you found helpful in the past?",
        "I hear you. Stress can build up gradually. "
        "Have you tried incorporating brief mindfulness moments into your day?",
    ],
    "neutral": [
        "Thank you for sharing. How has that been affecting your daily routine?",
        "I appreciate you being open. Can you tell me more about what that's like for you?",
        "That's helpful context. How long have you been experiencing this?",
    ],
}

LIVE_ANALYSIS_INSIGHTS = [
    "I'm noticing some tension in your facial expression. How are you feeling right now?",
    "Your voice patterns suggest you might be experiencing some stress. Would you like to talk about it?",
    "I'm detecting subtle micro-expressions that may indicate anxiety. Let's check in — how is your day going?",
    "Your emotional readings show some fluctuation. This is normal, but I'd like to understand what you're thinking about.",
    "I notice your stress levels have shifted. Has something been on your mind lately?",
    "Your analysis shows signs of elevated emotional activity. Would you like to try a brief breathing exercise?",
    "Based on your current readings, I'd recommend a quick grounding technique. Can I walk you through one?",
    "I'm seeing patterns that suggest you might benefit from a moment of reflection. What's the most pressing thing on your mind?",
]


def _detect_keyword_category(text: str) -> str:
    """Detect the emotional category of the patient's message."""
    lower = text.lower()
    for keyword in STRESS_KEYWORDS["high_risk"]:
        if keyword in lower:
            return "high_risk"
    for keyword in STRESS_KEYWORDS["distress"]:
        if keyword in lower:
            return "distress"
    for keyword in STRESS_KEYWORDS["moderate"]:
        if keyword in lower:
            return "moderate"
    return "neutral"


def _generate_ai_response(
    text: str,
    stress_level: float,
    mode: str,
    message_history: List[Dict],
) -> Tuple[str, List[str]]:
    """Generate a context-aware AI response.

    Returns (response_text, alerts).
    """
    alerts: List[str] = []
    category = _detect_keyword_category(text)

    if category == "high_risk":
        alerts.append("⚠️ CRISIS: Self-harm related content detected — crisis resources provided")
        response = random.choice(EMPATHETIC_RESPONSES["high_risk"])
    elif category == "distress" or stress_level > 70:
        if stress_level > 70:
            alerts.append("Elevated stress detected during conversation")
        response = random.choice(EMPATHETIC_RESPONSES["distress"])
    elif category == "moderate" or stress_level > 45:
        response = random.choice(EMPATHETIC_RESPONSES["moderate"])
    else:
        response = random.choice(EMPATHETIC_RESPONSES["neutral"])

    # Adapt based on conversation length
    if len(message_history) > 10:
        response += " We've been talking for a while now — how are you feeling compared to when we started?"

    return response, alerts


def _generate_demo_analysis() -> Dict:
    """Generate realistic demo analysis data for consultation."""
    stress = max(0, min(100, 30 + random.gauss(0, 15)))
    anxiety = max(0, min(100, 25 + random.gauss(0, 12)))
    stability = max(0, min(100, 100 - stress * 0.7 + random.gauss(0, 3)))
    depression_risk = max(0, min(100, stress * 0.4 + anxiety * 0.3 + random.gauss(0, 5)))
    overall = max(0, min(100, stress * 0.35 + anxiety * 0.35 + depression_risk * 0.3))

    emotions_raw = {
        "neutral": max(0, 40 - stress * 0.3 + random.gauss(0, 5)),
        "happy": max(0, 20 - stress * 0.2 + random.gauss(0, 3)),
        "tense": max(0, stress * 0.4 + random.gauss(0, 4)),
        "anxious": max(0, anxiety * 0.5 + random.gauss(0, 3)),
        "sad": max(0, depression_risk * 0.3 + random.gauss(0, 3)),
        "fear": max(0, anxiety * 0.2 + random.gauss(0, 2)),
        "surprised": max(0, 5 + random.gauss(0, 3)),
    }
    total = sum(emotions_raw.values()) or 1.0
    emotions = {k: round(v / total * 100, 1) for k, v in emotions_raw.items()}

    return {
        "stress": round(stress, 1),
        "anxiety": round(anxiety, 1),
        "stability": round(stability, 1),
        "depression_risk": round(depression_risk, 1),
        "overall_risk": round(overall, 1),
        "emotions": emotions,
        "voice_freq": round(180 + random.gauss(0, 30), 1),
        "voice_amplitude": round(0.4 + random.gauss(0, 0.1), 3),
        "micro_expression_pct": round(random.uniform(2, 15), 1),
        "confidence": round(random.uniform(0.72, 0.95), 3),
    }


# ---------------------------------------------------------------------------
# PHQ-9 / GAD-7 scoring
# ---------------------------------------------------------------------------

def _score_phq9(answers: Dict[int, int]) -> Tuple[int, str]:
    """Compute PHQ-9 score and severity level."""
    score = sum(answers.get(i, 0) for i in range(1, 10))
    if score <= 4:
        level = "Minimal"
    elif score <= 9:
        level = "Mild"
    elif score <= 14:
        level = "Moderate"
    elif score <= 19:
        level = "Moderately Severe"
    else:
        level = "Severe"
    return score, level


def _score_gad7(answers: Dict[int, int]) -> Tuple[int, str]:
    """Compute GAD-7 score and severity level."""
    score = sum(answers.get(i, 0) for i in range(10, 17))
    if score <= 4:
        level = "Minimal"
    elif score <= 9:
        level = "Mild"
    elif score <= 14:
        level = "Moderate"
    else:
        level = "Severe"
    return score, level


def _generate_assessment_report(
    phq9_score: int,
    phq9_level: str,
    gad7_score: int,
    gad7_level: str,
    q9_positive: bool,
    q17_positive: bool,
) -> Tuple[str, List[str]]:
    """Generate clinical assessment report text and recommendations."""
    lines = [
        f"📊 **Clinical Assessment Report**\n",
        f"**PHQ-9 Score:** {phq9_score}/27 — {phq9_level} Depression",
        f"**GAD-7 Score:** {gad7_score}/21 — {gad7_level} Anxiety\n",
    ]

    recs: List[str] = []

    # PHQ-9 recommendations
    if phq9_score <= 4:
        recs.append("Depression screening shows minimal symptoms. Continue regular wellness activities.")
    elif phq9_score <= 9:
        recs.append("Mild depressive symptoms detected. Consider lifestyle modifications: regular exercise, sleep hygiene, social connection.")
    elif phq9_score <= 14:
        recs.append("Moderate depression indicated. Professional consultation recommended. Consider evidence-based therapies (CBT, IPT).")
    elif phq9_score <= 19:
        recs.append("Moderately severe depression. Strongly recommend professional therapy. Medication evaluation may be appropriate.")
    else:
        recs.append("⚠️ Severe depression indicated. Immediate professional intervention recommended. Consider combined therapy and pharmacological treatment.")

    # GAD-7 recommendations
    if gad7_score <= 4:
        recs.append("Anxiety levels are within normal range.")
    elif gad7_score <= 9:
        recs.append("Mild anxiety symptoms. Practice relaxation techniques: box breathing, progressive muscle relaxation.")
    elif gad7_score <= 14:
        recs.append("Moderate anxiety detected. Consider CBT-based anxiety management. Evaluate environmental stressors.")
    else:
        recs.append("⚠️ Severe anxiety indicated. Professional treatment strongly recommended.")

    # Combined
    if phq9_score > 10 or gad7_score > 10:
        recs.append("Based on your scores, we strongly suggest scheduling a follow-up with a licensed mental health professional.")

    if q9_positive or q17_positive:
        recs.append(
            "🚨 IMPORTANT: You indicated thoughts of self-harm. Please reach out immediately:\n"
            "  • National Suicide Prevention Lifeline: 988\n"
            "  • Crisis Text Line: Text HOME to 741741\n"
            "  • International: https://www.iasp.info"
        )

    summary = "\n".join(lines) + "\n**Recommendations:**\n" + "\n".join(f"• {r}" for r in recs)
    return summary, recs


# ---------------------------------------------------------------------------
# REST Endpoints
# ---------------------------------------------------------------------------

@router.post("/start", response_model=ConsultationStartResponse, status_code=status.HTTP_201_CREATED)
async def start_consultation(
    body: ConsultationStartRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConsultationStartResponse:
    """Create a new consultation session."""
    consultation = Consultation(
        user_id=current_user.id,
        model_rank=body.model_rank,
        mode=body.mode,
    )
    db.add(consultation)
    await db.flush()

    ws_url = f"/ws/consultation/{consultation.id}"

    return ConsultationStartResponse(
        consultation_id=consultation.id,
        websocket_url=ws_url,
        mode=consultation.mode,
        model_rank=consultation.model_rank,
        started_at=consultation.started_at.isoformat() if consultation.started_at else "",
    )


@router.post("/{consultation_id}/end", response_model=ConsultationEndResponse)
async def end_consultation(
    consultation_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConsultationEndResponse:
    """End a consultation and generate summary."""
    result = await db.execute(
        select(Consultation).where(
            Consultation.id == consultation_id,
            Consultation.user_id == current_user.id,
        )
    )
    consultation = result.scalar_one_or_none()
    if consultation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    consultation.ended_at = datetime.now(timezone.utc)
    consultation.status = "completed"
    if consultation.started_at:
        consultation.duration_seconds = int((consultation.ended_at - consultation.started_at).total_seconds())

    # Get average risk from messages
    msgs_result = await db.execute(
        select(
            func.avg(ConsultationMessage.stress_at_message),
            func.count(ConsultationMessage.id),
        ).where(ConsultationMessage.consultation_id == consultation_id)
    )
    row = msgs_result.one()
    avg_risk = float(row[0] or 0)
    consultation.final_risk_score = round(avg_risk, 2)

    # Generate summary
    msg_count = row[1] or 0
    duration_min = (consultation.duration_seconds or 0) // 60
    consultation.summary_text = (
        f"Consultation completed in {duration_min}m with {msg_count} messages exchanged. "
        f"Average stress: {avg_risk:.1f}/100. Mode: {consultation.mode}."
    )

    # Check for assessment results
    assess_result = await db.execute(
        select(AssessmentResult).where(AssessmentResult.consultation_id == consultation_id)
    )
    assessment = assess_result.scalar_one_or_none()

    await db.flush()

    return ConsultationEndResponse(
        consultation_id=consultation.id,
        duration_seconds=consultation.duration_seconds or 0,
        summary=consultation.summary_text or "",
        phq9_score=assessment.phq9_score if assessment else None,
        gad7_score=assessment.gad7_score if assessment else None,
        final_risk_score=consultation.final_risk_score,
        recommendations=assessment.recommendations_json if assessment else [],
    )


@router.get("/{consultation_id}/history", response_model=ConsultationHistoryResponse)
async def get_consultation_history(
    consultation_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConsultationHistoryResponse:
    """Get full message history for a consultation."""
    result = await db.execute(
        select(Consultation).where(
            Consultation.id == consultation_id,
            Consultation.user_id == current_user.id,
        )
    )
    consultation = result.scalar_one_or_none()
    if consultation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    msgs_result = await db.execute(
        select(ConsultationMessage)
        .where(ConsultationMessage.consultation_id == consultation_id)
        .order_by(ConsultationMessage.timestamp)
    )
    messages = msgs_result.scalars().all()

    assess_result = await db.execute(
        select(AssessmentResult).where(AssessmentResult.consultation_id == consultation_id)
    )
    assessment = assess_result.scalar_one_or_none()

    return ConsultationHistoryResponse(
        consultation_id=consultation.id,
        mode=consultation.mode,
        status=consultation.status,
        started_at=consultation.started_at.isoformat() if consultation.started_at else "",
        ended_at=consultation.ended_at.isoformat() if consultation.ended_at else None,
        duration_seconds=consultation.duration_seconds,
        model_rank=consultation.model_rank,
        final_risk_score=consultation.final_risk_score,
        messages=[
            ConsultationMessageResponse(
                id=m.id,
                sender=m.sender,
                message_text=m.message_text,
                timestamp=m.timestamp.isoformat() if m.timestamp else "",
                stress_at_message=m.stress_at_message,
                anxiety_at_message=m.anxiety_at_message,
                emotions_json=m.emotions_json,
                is_assessment_question=m.is_assessment_question or False,
                assessment_q_index=m.assessment_q_index,
                assessment_answer=m.assessment_answer,
            )
            for m in messages
        ],
        assessment_result=(
            AssessmentResultResponse(
                id=assessment.id,
                consultation_id=assessment.consultation_id,
                phq9_score=assessment.phq9_score,
                gad7_score=assessment.gad7_score,
                phq9_level=assessment.phq9_level or "",
                gad7_level=assessment.gad7_level or "",
                q9_positive=assessment.q9_positive or False,
                q17_positive=assessment.q17_positive or False,
                completed_at=assessment.completed_at.isoformat() if assessment.completed_at else "",
                recommendations=assessment.recommendations_json or [],
            )
            if assessment
            else None
        ),
    )


@router.get("/all", response_model=ConsultationListResponse)
async def list_consultations(
    page: int = 1,
    page_size: int = 20,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConsultationListResponse:
    """List all consultations for the current user (paginated)."""
    offset = (page - 1) * page_size

    count_result = await db.execute(
        select(func.count(Consultation.id)).where(Consultation.user_id == current_user.id)
    )
    total = count_result.scalar() or 0

    result = await db.execute(
        select(Consultation)
        .where(Consultation.user_id == current_user.id)
        .order_by(desc(Consultation.started_at))
        .offset(offset)
        .limit(page_size)
    )
    consultations = result.scalars().all()

    summaries: List[ConsultationSummaryResponse] = []
    for c in consultations:
        # Count messages
        msg_count_result = await db.execute(
            select(func.count(ConsultationMessage.id)).where(
                ConsultationMessage.consultation_id == c.id
            )
        )
        msg_count = msg_count_result.scalar() or 0

        # Check assessment
        assess_result = await db.execute(
            select(AssessmentResult).where(AssessmentResult.consultation_id == c.id)
        )
        assessment = assess_result.scalar_one_or_none()

        summaries.append(
            ConsultationSummaryResponse(
                id=c.id,
                user_id=c.user_id,
                started_at=c.started_at.isoformat() if c.started_at else "",
                ended_at=c.ended_at.isoformat() if c.ended_at else None,
                duration_seconds=c.duration_seconds,
                model_rank=c.model_rank,
                mode=c.mode,
                status=c.status,
                final_risk_score=c.final_risk_score,
                message_count=msg_count,
                assessment_completed=assessment is not None,
                phq9_score=assessment.phq9_score if assessment else None,
                gad7_score=assessment.gad7_score if assessment else None,
            )
        )

    return ConsultationListResponse(
        consultations=summaries,
        total=total,
        page=page,
        page_size=page_size,
    )


# ---------------------------------------------------------------------------
# WebSocket Endpoint
# ---------------------------------------------------------------------------

@router.websocket("/ws/consultation/{consultation_id}")
async def websocket_consultation(websocket: WebSocket, consultation_id: str) -> None:
    """WebSocket for real-time consultation with AI analysis + conversation."""

    # Authenticate
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=4001, reason="Missing authentication token")
        return

    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        await websocket.close(code=4001, reason="Invalid token")
        return

    user_id = payload.get("sub")

    await manager.connect(websocket, f"consult-{consultation_id}")
    logger.info(f"Consultation WS connected: consult_id={consultation_id}, user={user_id}")

    # In-memory state for this session
    message_history: List[Dict] = []
    assessment_answers: Dict[int, int] = {}
    current_mode = "live"
    current_q_index = 1
    live_insight_counter = 0

    try:
        # Send welcome message
        welcome = {
            "type": "ai_message",
            "ai_response": "Welcome to your consultation session. I'm here to support you. "
                           "You can switch between Live Analysis, Structured Assessment, or Free Conversation modes using the tabs above. "
                           "How are you feeling today?",
            "stress_update": _generate_demo_analysis(),
            "alerts": [],
        }
        await manager.send_json(websocket, welcome)

        # Save welcome message to DB
        async with async_session_factory() as db:
            msg = ConsultationMessage(
                consultation_id=consultation_id,
                sender="ai",
                message_text=welcome["ai_response"],
            )
            db.add(msg)
            await db.commit()

        while True:
            raw = await websocket.receive_text()
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                await manager.send_json(websocket, {"error": "Invalid JSON"})
                continue

            msg_type = data.get("type", "message")

            # --- Mode switch ---
            if msg_type == "switch_mode":
                new_mode = data.get("mode", "live")
                current_mode = new_mode
                if new_mode == "assessment":
                    current_q_index = 1
                    assessment_answers.clear()
                response = {
                    "type": "mode_switched",
                    "mode": new_mode,
                    "message": f"Switched to {new_mode} mode",
                }
                if new_mode == "assessment":
                    q = ASSESSMENT_QUESTIONS[0]
                    response["question"] = {
                        "index": q["index"],
                        "category": q["category"],
                        "text": q["text"],
                        "options": ANSWER_OPTIONS,
                        "total": len(ASSESSMENT_QUESTIONS),
                    }
                    # Save assessment question to DB
                    async with async_session_factory() as db:
                        msg = ConsultationMessage(
                            consultation_id=consultation_id,
                            sender="ai",
                            message_text=f"Q{q['index']}: {q['text']}",
                            is_assessment_question=True,
                            assessment_q_index=q["index"],
                        )
                        db.add(msg)
                        await db.commit()
                await manager.send_json(websocket, response)
                continue

            # --- Model switch ---
            if msg_type == "switch_model":
                new_rank = data.get("model_rank", 1)
                rank_names = {1: "Gold Standard", 2: "High Precision", 3: "Efficient Inference"}
                rank_f1 = {1: 79.5, 2: 79.1, 3: 78.9}
                async with async_session_factory() as db:
                    result = await db.execute(
                        select(Consultation).where(Consultation.id == consultation_id)
                    )
                    c = result.scalar_one_or_none()
                    if c:
                        c.model_rank = new_rank
                        await db.commit()
                await manager.send_json(websocket, {
                    "type": "model_switched",
                    "model_rank": new_rank,
                    "name": rank_names.get(new_rank, "Unknown"),
                    "f1": rank_f1.get(new_rank, 0),
                    "message": f"Switched to Rank #{new_rank} — {rank_names.get(new_rank, 'Unknown')} (F1: {rank_f1.get(new_rank, 0)}%)",
                })
                continue

            # --- Assessment answer ---
            if msg_type == "assessment_answer":
                answer_val = data.get("answer", 0)
                q_idx = data.get("question_index", current_q_index)
                assessment_answers[q_idx] = answer_val

                # Save answer to DB
                async with async_session_factory() as db:
                    msg = ConsultationMessage(
                        consultation_id=consultation_id,
                        sender="patient",
                        message_text=f"Answer to Q{q_idx}: {ANSWER_OPTIONS[min(answer_val, 3)]['label']}",
                        is_assessment_question=True,
                        assessment_q_index=q_idx,
                        assessment_answer=answer_val,
                    )
                    db.add(msg)
                    await db.commit()

                analysis = _generate_demo_analysis()

                # Check for crisis (Q9 or Q17)
                crisis_alerts: List[str] = []
                if q_idx == 9 and answer_val > 0:
                    crisis_alerts.append(
                        "⚠️ CRISIS ALERT: Positive response to self-harm question. "
                        "Crisis resources: National Suicide Prevention Lifeline: 988 | "
                        "Crisis Text Line: Text HOME to 741741 | https://www.iasp.info"
                    )
                if q_idx == 17 and answer_val > 0:
                    crisis_alerts.append(
                        "⚠️ SAFETY ALERT: Positive response to safety question. "
                        "Crisis resources: 988 Suicide & Crisis Lifeline | "
                        "Text HOME to 741741 | https://www.iasp.info"
                    )

                # Move to next question or finish
                if q_idx < len(ASSESSMENT_QUESTIONS):
                    current_q_index = q_idx + 1
                    q = ASSESSMENT_QUESTIONS[current_q_index - 1]
                    response = {
                        "type": "assessment_next",
                        "question": {
                            "index": q["index"],
                            "category": q["category"],
                            "text": q["text"],
                            "options": ANSWER_OPTIONS,
                            "total": len(ASSESSMENT_QUESTIONS),
                        },
                        "progress": q_idx,
                        "stress_update": analysis,
                        "alerts": crisis_alerts,
                    }
                    # Save next question to DB
                    async with async_session_factory() as db:
                        ai_msg = ConsultationMessage(
                            consultation_id=consultation_id,
                            sender="ai",
                            message_text=f"Q{q['index']}: {q['text']}",
                            is_assessment_question=True,
                            assessment_q_index=q["index"],
                            stress_at_message=analysis["stress"],
                            anxiety_at_message=analysis["anxiety"],
                        )
                        db.add(ai_msg)
                        await db.commit()
                else:
                    # Assessment complete — compute scores
                    phq9_score, phq9_level = _score_phq9(assessment_answers)
                    gad7_score, gad7_level = _score_gad7(assessment_answers)
                    q9_positive = assessment_answers.get(9, 0) > 0
                    q17_positive = assessment_answers.get(17, 0) > 0

                    report_text, recommendations = _generate_assessment_report(
                        phq9_score, phq9_level, gad7_score, gad7_level,
                        q9_positive, q17_positive,
                    )

                    # Save to DB
                    async with async_session_factory() as db:
                        assessment_result = AssessmentResult(
                            consultation_id=consultation_id,
                            phq9_score=phq9_score,
                            gad7_score=gad7_score,
                            phq9_level=phq9_level,
                            gad7_level=gad7_level,
                            q9_positive=q9_positive,
                            q17_positive=q17_positive,
                            recommendations_json=recommendations,
                        )
                        db.add(assessment_result)

                        ai_msg = ConsultationMessage(
                            consultation_id=consultation_id,
                            sender="ai",
                            message_text=report_text,
                            stress_at_message=analysis["stress"],
                            anxiety_at_message=analysis["anxiety"],
                        )
                        db.add(ai_msg)
                        await db.commit()

                    response = {
                        "type": "assessment_complete",
                        "report": report_text,
                        "phq9_score": phq9_score,
                        "phq9_level": phq9_level,
                        "gad7_score": gad7_score,
                        "gad7_level": gad7_level,
                        "q9_positive": q9_positive,
                        "q17_positive": q17_positive,
                        "recommendations": recommendations,
                        "stress_update": analysis,
                        "alerts": crisis_alerts,
                    }

                await manager.send_json(websocket, response)
                continue

            # --- Regular message (live / free mode) ---
            patient_text = data.get("text", "")
            frame_b64 = data.get("frame")
            audio_b64 = data.get("audio")

            # Run analysis
            analysis = _generate_demo_analysis()

            # Generate AI response
            ai_response, alerts = _generate_ai_response(
                patient_text, analysis["stress"], current_mode, message_history,
            )

            # In live mode, periodic insights
            if current_mode == "live":
                live_insight_counter += 1
                if live_insight_counter % 8 == 0:  # Every ~16 seconds
                    insight = random.choice(LIVE_ANALYSIS_INSIGHTS)
                    ai_response = insight + "\n\n" + ai_response if patient_text else insight

            message_history.append({"sender": "patient", "text": patient_text})
            message_history.append({"sender": "ai", "text": ai_response})

            # Save messages to DB
            async with async_session_factory() as db:
                if patient_text:
                    patient_msg = ConsultationMessage(
                        consultation_id=consultation_id,
                        sender="patient",
                        message_text=patient_text,
                        stress_at_message=analysis["stress"],
                        anxiety_at_message=analysis["anxiety"],
                        emotions_json=analysis["emotions"],
                    )
                    db.add(patient_msg)

                ai_msg = ConsultationMessage(
                    consultation_id=consultation_id,
                    sender="ai",
                    message_text=ai_response,
                    stress_at_message=analysis["stress"],
                    anxiety_at_message=analysis["anxiety"],
                    emotions_json=analysis["emotions"],
                )
                db.add(ai_msg)
                await db.commit()

            response = {
                "type": "ai_message",
                "ai_response": ai_response,
                "stress_update": analysis,
                "emotions": analysis["emotions"],
                "alerts": alerts,
            }
            await manager.send_json(websocket, response)

    except WebSocketDisconnect:
        logger.info(f"Consultation WS disconnected: consult_id={consultation_id}")
    except Exception as e:
        logger.error(f"Consultation WS error: {e}")
    finally:
        manager.disconnect(websocket, f"consult-{consultation_id}")
