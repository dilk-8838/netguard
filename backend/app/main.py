import hashlib
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text

from app.core.rate_limit import is_rate_limited
from app.core.database import Base, engine
from app.core.config import settings
from app.models.user import User
from app.models.session import Session
from app.models.configuration import Configuration
from app.api.auth import router as auth_router
from app.api.configurations import router as configuration_router
from app.models.scan import Scan
from app.models.scan_configuration import ScanConfiguration
from app.api.scans import router as scan_router
from app.api.simulator import router as simulator_router
from app.api.standards import router as standards_router
from app.models.finding import Finding
from app.models.scan_batch import ScanBatch
from app.models.scan_batch_item import ScanBatchItem
from app.models.ai_provider_state import AIProviderState
from app.api.scan_batches import recover_incomplete_batches, router as scan_batch_router
from app.api.ai_providers import router as ai_provider_router


Base.metadata.create_all(bind=engine)

# Lightweight compatibility migration for existing NetGuard databases.
# SQLAlchemy create_all does not add columns to tables that already exist.
configuration_columns = {
    column["name"]
    for column in inspect(engine).get_columns("configurations")
}
if "config_text" not in configuration_columns:
    with engine.begin() as connection:
        connection.execute(
            text("ALTER TABLE configurations ADD COLUMN config_text TEXT")
        )

if "config_ciphertext" not in configuration_columns:
    with engine.begin() as connection:
        connection.execute(
            text("ALTER TABLE configurations ADD COLUMN config_ciphertext TEXT")
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    recovery_thread = threading.Thread(
        target=recover_incomplete_batches,
        name="netguard-batch-recovery",
        daemon=True,
    )
    recovery_thread.start()
    yield


app = FastAPI(
    title="NetGuard API",
    description="Deterministic Network Security Compliance Auditor with optional AI explanations",
    version="1.0.0",
    lifespan=lifespan,
)

default_cors_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://localhost",
    "capacitor://localhost",
    "https://netguard-ivory.vercel.app",
    "https://netguard-lrde.vercel.app",
]

extra_cors_origins = [
    origin.strip()
    for origin in settings.cors_origins.split(",")
    if origin.strip()
]

allowed_cors_origins = list(dict.fromkeys(default_cors_origins + extra_cors_origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

@app.middleware("http")
async def security_middleware(
    request: Request,
    call_next
):
    client_ip = request.client.host if request.client else "unknown"
    session_token = request.cookies.get("netguard_session")
    session_fingerprint = (
        hashlib.sha256(session_token.encode()).hexdigest()[:16]
        if session_token
        else "anonymous"
    )
    client_id = f"{client_ip}:{session_fingerprint}"

    if request.method in {"POST", "PUT", "PATCH", "DELETE"} and session_token:
        origin = request.headers.get("origin")
        native_client = request.headers.get("x-netguard-client", "").strip().lower()

        # Browser requests must come from an explicitly trusted NetGuard
        # frontend. Capacitor's native WebView can omit or rewrite Origin on
        # authenticated requests, so the Android app identifies itself with a
        # dedicated client header. A hostile website cannot use this as a CSRF
        # bypass because sending a custom header cross-origin requires a CORS
        # preflight, which is still restricted to allowed_cors_origins above.
        trusted_browser_origin = bool(origin and origin in allowed_cors_origins)
        trusted_native_client = native_client == "android"

        if not trusted_browser_origin and not trusted_native_client:
            return JSONResponse(
                status_code=403,
                content={"detail": "Request origin is not allowed."}
            )

    rate_limited, retry_after = is_rate_limited(
        client_id,
        request.method,
        request.url.path
    )

    if rate_limited:
        return JSONResponse(
            status_code=429,
            content={
                "detail": "Too many requests. Please try again later."
            },
            headers={
                "Retry-After": str(retry_after)
            }
        )

    response = await call_next(request)

    if session_token:
        response.headers["Cache-Control"] = "no-store"

    # Prevent browsers from guessing content types.
    response.headers["X-Content-Type-Options"] = "nosniff"

    # Prevent the API from being embedded in frames.
    response.headers["X-Frame-Options"] = "DENY"

    # Limit referrer information.
    response.headers[
        "Referrer-Policy"
    ] = "strict-origin-when-cross-origin"

    # Disable unnecessary browser capabilities.
    response.headers[
        "Permissions-Policy"
    ] = "geolocation=(), microphone=(), camera=()"

    return response

app.include_router(auth_router)
app.include_router(configuration_router)
app.include_router(scan_router)
app.include_router(simulator_router)
app.include_router(standards_router)
app.include_router(scan_batch_router)
app.include_router(ai_provider_router)


@app.get("/")
def root():
    return {"message": "NetGuard API is running"}


@app.get("/api/health")
def health_check():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {
            "status": "healthy",
            "database": "connected",
            "version": app.version,
        }
    except Exception:
        return JSONResponse(
            status_code=503,
            content={
                "status": "degraded",
                "database": "unavailable",
                "version": app.version,
            },
        )
