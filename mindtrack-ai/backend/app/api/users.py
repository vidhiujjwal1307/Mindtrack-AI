"""User profile management API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import hash_password, validate_password_strength, verify_password
from app.db.models import User
from app.api.auth import get_current_user
from app.schemas.auth import UserResponse

from pydantic import BaseModel, Field
from typing import Optional

router = APIRouter(prefix="/users", tags=["Users"])


class ProfileUpdateRequest(BaseModel):
    """Update user profile fields."""
    name: Optional[str] = None
    institution: Optional[str] = None


class PasswordChangeRequest(BaseModel):
    """Change password request."""
    current_password: str
    new_password: str = Field(..., min_length=8)


def _user_response(user: User) -> UserResponse:
    """Helper to build a UserResponse from a User model."""
    return UserResponse(
        id=user.id,
        email=user.email,
        name=user.name,
        institution=user.institution,
        role=user.role,
        is_verified=user.is_verified,
        created_at=user.created_at.isoformat() if user.created_at else "",
    )


@router.get("/me", response_model=UserResponse)
@router.get("/profile", response_model=UserResponse)
async def get_profile(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Get current user profile."""
    return _user_response(current_user)


@router.put("/me", response_model=UserResponse)
@router.put("/profile", response_model=UserResponse)
async def update_profile(
    body: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Update user profile fields."""
    if body.name is not None:
        current_user.name = body.name
    if body.institution is not None:
        current_user.institution = body.institution

    await db.flush()
    return _user_response(current_user)


@router.put("/me/password")
@router.post("/change-password")
async def change_password(
    body: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Change the current user's password."""
    if not current_user.hashed_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot change password for OAuth-only accounts",
        )

    if not verify_password(body.current_password, current_user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Current password is incorrect")

    is_valid, issues = validate_password_strength(body.new_password)
    if not is_valid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="; ".join(issues))

    current_user.hashed_password = hash_password(body.new_password)
    await db.flush()

    return {"message": "Password changed successfully"}


@router.delete("/account")
async def delete_account(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Delete the current user's account and all associated data."""
    await db.delete(current_user)
    await db.flush()
    return {"message": "Account deleted successfully"}

