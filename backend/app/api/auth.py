import hashlib
import secrets
from datetime import datetime, timedelta
from fastapi import APIRouter, Cookie , Depends, HTTPException, Response
from sqlalchemy.orm import Session
from passlib.context import CryptContext

from app.core.database import SessionLocal
from app.models.user import User
from app.models.session import Session as UserSession
from app.schemas.auth import RegisterRequest, LoginRequest
from pydantic import BaseModel, Field


router = APIRouter(prefix="/api/auth", tags=["Authentication"])

pwd_context = CryptContext(
    schemes=["argon2"],
    deprecated="auto"
)

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8)

def create_session_token():
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode()).hexdigest()

    return token, token_hash

def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


@router.post("/register")
def register(
    user_data: RegisterRequest,
    db: Session = Depends(get_db)
):
    existing_user = (
        db.query(User)
        .filter(User.email == user_data.email)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="An account with this email already exists."
        )

    password_hash = pwd_context.hash(user_data.password)

    user = User(
        full_name=user_data.full_name,
        email=user_data.email,
        password_hash=password_hash
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "message": "Account created successfully.",
        "user_id": user.id
    }

@router.post("/login")
def login(
    user_data: LoginRequest,
    response: Response,
    db: Session = Depends(get_db)
):
    user = (
        db.query(User)
        .filter(User.email == user_data.email)
        .first()
    )

    if not user or not pwd_context.verify(
        user_data.password,
        user.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password."
        )

    token, token_hash = create_session_token()

    new_session = UserSession(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.utcnow() + timedelta(days=7)
    )

    db.add(new_session)
    db.commit()
    db.refresh(new_session)

    response.set_cookie(
    key="netguard_session",
    value=token,
    httponly=True,
    secure=True,
    samesite="none",
    max_age=60 * 60 * 24 * 7,
    path="/"
)

    return {
        "message": "Login successful.",
        "user_id": user.id
    }

def get_current_user(
    netguard_session: str | None = Cookie(default=None),
    db: Session = Depends(get_db)
):
    if not netguard_session:
        raise HTTPException(
            status_code=401,
            detail="Not authenticated."
        )

    token_hash = hashlib.sha256(
        netguard_session.encode()
    ).hexdigest()

    session_row = (
        db.query(UserSession, User)
        .join(User, User.id == UserSession.user_id)
        .filter(UserSession.token_hash == token_hash)
        .first()
    )

    if not session_row:
        raise HTTPException(
            status_code=401,
            detail="Invalid session."
        )

    user_session, user = session_row
    now = datetime.utcnow()

    if user_session.revoked_at is not None:
        raise HTTPException(
            status_code=401,
            detail="Session has been revoked."
        )

    if user_session.expires_at <= now:
        raise HTTPException(
            status_code=401,
            detail="Session has expired."
        )

    if not user.is_active:
        raise HTTPException(
            status_code=401,
            detail="User account is inactive."
        )

    # Avoid a database write on every authenticated API request.
    # Refresh session activity at most once every five minutes.
    if (
        user_session.last_used_at is None
        or user_session.last_used_at <= now - timedelta(minutes=5)
    ):
        user_session.last_used_at = now
        db.commit()

    return user

@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email
    }

@router.post("/change-password")
def change_password(
    password_data: ChangePasswordRequest,
    response: Response,
    netguard_session: str | None = Cookie(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Verify the current password.
    if not pwd_context.verify(
        password_data.current_password,
        current_user.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Current password is incorrect."
        )

    # Do not allow the user to reuse the same password.
    if pwd_context.verify(
        password_data.new_password,
        current_user.password_hash
    ):
        raise HTTPException(
            status_code=400,
            detail="New password must be different from the current password."
        )

    # Hash the new password using the existing Argon2 configuration.
    current_user.password_hash = pwd_context.hash(
        password_data.new_password
    )

    # Keep the current authenticated session active, but revoke
    # all other active sessions for this account.
    if netguard_session:
        current_token_hash = hashlib.sha256(
            netguard_session.encode()
        ).hexdigest()

        db.query(UserSession).filter(
            UserSession.user_id == current_user.id,
            UserSession.token_hash != current_token_hash,
            UserSession.revoked_at.is_(None)
        ).update(
            {
                UserSession.revoked_at: datetime.utcnow()
            },
            synchronize_session=False
        )

    db.commit()

    return {
        "message": "Password changed successfully."
    }

@router.post("/logout")
def logout(
    response: Response,
    netguard_session: str | None = Cookie(default=None),
    db: Session = Depends(get_db)
):
    if netguard_session:
        token_hash = hashlib.sha256(
            netguard_session.encode()
        ).hexdigest()

        user_session = (
            db.query(UserSession)
            .filter(UserSession.token_hash == token_hash)
            .first()
        )

        if user_session:
            user_session.revoked_at = datetime.utcnow()
            db.commit()

    response.delete_cookie(
    key="netguard_session",
    path="/"
)

    return {
        "message": "Logout successful."
    }

@router.post("/logout-all")
def logout_all(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    db.query(UserSession).filter(
        UserSession.user_id == current_user.id,
        UserSession.revoked_at.is_(None)
    ).update(
        {
            UserSession.revoked_at: datetime.utcnow()
        },
        synchronize_session=False
    )

    db.commit()

    response.delete_cookie(
    key="netguard_session",
    path="/"
)

    return {
        "message": "Logged out from all devices."
    }


@router.get("/protected-test")
def protected_test(
    current_user: User = Depends(get_current_user)
):
    return {
        "message": "You are authenticated.",
        "user_id": current_user.id,
        "email": current_user.email
    }