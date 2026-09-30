from fastapi import APIRouter, Depends

from app.api.auth import get_current_user
from app.core.config import settings
from app.models.user import User
from app.services.cloudflare_llama_service import get_cloudflare_llama_status


router = APIRouter(prefix="/api/ai", tags=["AI Providers"])


@router.get("/providers")
def get_ai_providers(current_user: User = Depends(get_current_user)):
    llama_status = get_cloudflare_llama_status()

    return {
        "nvidia_nim": {
            "configured": bool(settings.nvidia_api_key.strip()),
            "available": bool(settings.nvidia_api_key.strip()),
            "model": "nvidia/nemotron-3-super-120b-a12b",
            "provider": "NVIDIA NIM",
        },
        "llama_3_2": llama_status,
        # Legacy compatibility key for older clients. It points to the
        # Cloudflare-hosted provider now; there is no localhost fallback.
        "local_llama": {
            **llama_status,
            "client_fallback": False,
        },
        "none": {
            "configured": True,
            "available": True,
            "model": None,
            "provider": None,
            "detail": "Deterministic findings only; no AI explanation is generated.",
        },
    }
