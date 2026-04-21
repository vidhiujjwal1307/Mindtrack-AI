"""MindTrack AI v4 — FastAPI main application entry point."""

from __future__ import annotations

import logging
import re
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from app.core.config import get_settings
from app.core.database import init_db, close_db
from app.core.redis_client import get_redis, close_redis
from app.core.security import hash_password
from app.api import auth, users, sessions, analysis, reports, consultation

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown lifecycle."""
    logger.info("Starting MindTrack AI v4...")

    # Initialize database tables
    try:
        await init_db()
        logger.info("Database initialized")
    except Exception as e:
        logger.warning(f"Database init warning (will retry on first request): {e}")

    # Initialize Redis
    try:
        redis = await get_redis()
        await redis.ping()
        logger.info("Redis connected")
    except Exception as e:
        logger.warning(f"Redis connection warning: {e}")

    # Seed demo user
    try:
        await _seed_demo_user()
    except Exception as e:
        logger.warning(f"Demo user seeding skipped: {e}")

    logger.info("MindTrack AI v4 ready!")
    logger.info(f"  Frontend: {settings.FRONTEND_URL}")
    logger.info(f"  API Docs: http://localhost:8000/docs")
    logger.info(f"  Demo Login: {settings.DEMO_EMAIL} / {settings.DEMO_PASSWORD}")

    yield

    # Shutdown
    logger.info("Shutting down MindTrack AI v4...")
    await close_db()
    await close_redis()


app = FastAPI(
    title="MindTrack AI",
    version="4.0.0",
    description="AI-Powered Mental Health Stress Detection Platform",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS — allow localhost + ngrok domains
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"(http://localhost(:\d+)?|https://.*\.ngrok-free\.app|https://.*\.ngrok\.io)",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(sessions.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(consultation.router, prefix="/api")
app.include_router(analysis.router)


@app.get("/health")
async def health_check() -> dict:
    """Health check endpoint."""
    return {
        "status": "healthy",
        "version": "4.0.0",
        "service": "MindTrack AI",
    }


@app.get("/api/stats")
async def get_stats() -> dict:
    """Return platform statistics for the dashboard."""
    from sqlalchemy import select, func
    from app.core.database import async_session_factory
    from app.db.models import Session as SessionModel, AnalysisReading, Consultation

    try:
        async with async_session_factory() as db:
            session_count = (await db.execute(select(func.count(SessionModel.id)))).scalar() or 0
            reading_count = (await db.execute(select(func.count(AnalysisReading.id)))).scalar() or 0
            avg_risk = (await db.execute(select(func.avg(SessionModel.final_risk_score)))).scalar() or 0
            high_risk_count = (await db.execute(
                select(func.count(SessionModel.id)).where(SessionModel.final_risk_score > 70)
            )).scalar() or 0
            consultation_count = (await db.execute(select(func.count(Consultation.id)))).scalar() or 0

        return {
            "total_sessions": session_count,
            "total_readings": reading_count,
            "avg_risk_score": round(float(avg_risk), 1),
            "high_risk_sessions": high_risk_count,
            "total_consultations": consultation_count,
            "model_accuracy": 79.5,
            "active_users": 1,
        }
    except Exception:
        return {
            "total_sessions": 0,
            "total_readings": 0,
            "avg_risk_score": 0,
            "high_risk_sessions": 0,
            "total_consultations": 0,
            "model_accuracy": 79.5,
            "active_users": 0,
        }


async def _seed_demo_user() -> None:
    """Create the demo user if it doesn't exist."""
    from sqlalchemy import select
    from app.core.database import async_session_factory
    from app.db.models import User

    async with async_session_factory() as db:
        result = await db.execute(select(User).where(User.email == settings.DEMO_EMAIL))
        user = result.scalar_one_or_none()
        if user is None:
            demo = User(
                email=settings.DEMO_EMAIL,
                name="Demo Researcher",
                institution="MindTrack AI Research Lab",
                role="admin",
                hashed_password=hash_password(settings.DEMO_PASSWORD),
                is_verified=True,
            )
            db.add(demo)
            await db.commit()
            logger.info(f"Demo user created: {settings.DEMO_EMAIL}")
        else:
            logger.info(f"Demo user already exists: {settings.DEMO_EMAIL}")


# ── Serve built frontend (MUST be last — catch-all SPA route) ──
FRONTEND_DIST = Path(__file__).resolve().parent / "frontend" / "dist"
if not FRONTEND_DIST.exists():
    FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"

if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="static")

    @app.get("/{full_path:path}")
    async def serve_frontend(request: Request, full_path: str):
        """Serve the SPA frontend. API/docs/health routes are handled above."""
        file_path = FRONTEND_DIST / full_path
        if full_path and file_path.exists() and file_path.is_file():
            return FileResponse(str(file_path))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
else:
    logger.info("Frontend dist not found — run 'npm run build' in frontend/ to enable single-port mode")

