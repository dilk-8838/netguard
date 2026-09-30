import ollama
from fastapi import APIRouter, Depends

from app.api.auth import get_current_user
from app.core.config import settings
from app.models.user import User


router = APIRouter(prefix="/api/ai", tags=["AI Providers"])


@router.get("/providers")
def get_ai_providers(current_user: User = Depends(get_current_user)):
    local_available = False
    local_error = None

    try:
        headers = {}
        if settings.ollama_api_key:
            headers["Authorization"] = f"Bearer {settings.ollama_api_key}"

        client = ollama.Client(
            host=settings.ollama_base_url,
            headers=headers or None,
            timeout=5.0,
        )
        models = client.list()
        names = {
            getattr(model, "model", None)
            for model in getattr(models, "models", [])
        }
        local_available = settings.ollama_model in names
        if not local_available:
            local_error = f"Configured model '{settings.ollama_model}' is not installed on the Ollama endpoint."
    except Exception:
        local_error = "The configured Ollama endpoint is currently unavailable."

    return {
        "nvidia_nim": {
            "configured": bool(settings.nvidia_api_key.strip()),
            "available": bool(settings.nvidia_api_key.strip()),
            "model": "nvidia/nemotron-3-super-120b-a12b",
        },
        "local_llama": {
            "configured": bool(settings.ollama_base_url.strip()),
            "available": local_available,
            "client_fallback": True,
            "model": settings.ollama_model,
            "endpoint": settings.ollama_base_url,
            "detail": (
                None
                if local_available
                else "Server-side Ollama is unavailable. NetGuard can fall back to an Ollama instance running on the analyst device."
            ),
        },
        "none": {
            "configured": True,
            "available": True,
            "model": None,
            "detail": "Deterministic findings only; no AI explanation is generated.",
        },
    }
