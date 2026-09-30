from datetime import datetime

import pytest
from fastapi import HTTPException

from app.services import cloudflare_llama_service as service


class FakeResponse:
    def __init__(self, status_code: int, payload: dict):
        self.status_code = status_code
        self._payload = payload
        self.is_success = 200 <= status_code < 300

    def json(self):
        return self._payload


def _finding():
    return {
        "rule_id": "TELNET-001",
        "title": "Telnet is enabled",
        "severity": "High",
        "description": "Telnet management access is enabled.",
        "evidence": "transport input telnet",
        "remediation": "Disable Telnet if it is not required.",
    }


def test_cloudflare_daily_quota_marks_llama_unavailable(monkeypatch):
    monkeypatch.setattr(service, "ensure_cloudflare_llama_available", lambda: {"available": True})
    monkeypatch.setattr(service.settings, "cloudflare_account_id", "account")
    monkeypatch.setattr(service.settings, "cloudflare_api_token", "token")

    reset = datetime(2026, 10, 1, 0, 0, 0)
    monkeypatch.setattr(service, "_disable_for_daily_quota", lambda: reset)
    monkeypatch.setattr(
        service.httpx,
        "post",
        lambda *args, **kwargs: FakeResponse(
            429,
            {
                "success": False,
                "errors": [
                    {
                        "code": 3036,
                        "message": "You have used up your daily free allocation of 10,000 neurons.",
                    }
                ],
            },
        ),
    )

    with pytest.raises(HTTPException) as exc:
        service.generate_cloudflare_llama_explanation(_finding())

    assert exc.value.status_code == 503
    assert exc.value.detail["code"] == "LLAMA_DAILY_QUOTA_EXHAUSTED"
    assert exc.value.detail["quota_exhausted"] is True
    assert exc.value.detail["disabled_until"].startswith("2026-10-01T00:00:00")


def test_cloudflare_capacity_429_does_not_mark_daily_quota(monkeypatch):
    monkeypatch.setattr(service, "ensure_cloudflare_llama_available", lambda: {"available": True})
    monkeypatch.setattr(service.settings, "cloudflare_account_id", "account")
    monkeypatch.setattr(service.settings, "cloudflare_api_token", "token")

    called = {"disabled": False}

    def should_not_disable():
        called["disabled"] = True
        return datetime(2026, 10, 1)

    monkeypatch.setattr(service, "_disable_for_daily_quota", should_not_disable)
    monkeypatch.setattr(
        service.httpx,
        "post",
        lambda *args, **kwargs: FakeResponse(
            429,
            {
                "success": False,
                "errors": [{"code": 3040, "message": "Capacity temporarily exceeded"}],
            },
        ),
    )

    with pytest.raises(HTTPException) as exc:
        service.generate_cloudflare_llama_explanation(_finding())

    assert exc.value.status_code == 503
    assert called["disabled"] is False


def test_disabled_llama_does_not_retry_cloudflare(monkeypatch):
    called = {"http": False}

    def unavailable():
        raise HTTPException(
            status_code=503,
            detail={
                "code": "LLAMA_UNAVAILABLE",
                "message": "Daily Cloudflare Workers AI free allocation is exhausted.",
                "quota_exhausted": True,
                "disabled_until": "2026-10-01T00:00:00Z",
            },
        )

    def should_not_call(*args, **kwargs):
        called["http"] = True
        raise AssertionError("Cloudflare should not be called while the provider is disabled.")

    monkeypatch.setattr(service, "ensure_cloudflare_llama_available", unavailable)
    monkeypatch.setattr(service.httpx, "post", should_not_call)

    with pytest.raises(HTTPException) as exc:
        service.generate_cloudflare_llama_explanation(_finding())

    assert exc.value.status_code == 503
    assert exc.value.detail["quota_exhausted"] is True
    assert called["http"] is False


def test_daily_quota_reset_is_next_midnight_utc():
    reset = service._utc_next_reset(datetime(2026, 9, 30, 23, 59, 59))
    assert reset == datetime(2026, 10, 1, 0, 0, 0)


def test_cloudflare_success_returns_validated_explanation(monkeypatch):
    monkeypatch.setattr(service, "ensure_cloudflare_llama_available", lambda: {"available": True})
    monkeypatch.setattr(service.settings, "cloudflare_account_id", "account")
    monkeypatch.setattr(service.settings, "cloudflare_api_token", "token")
    monkeypatch.setattr(service.settings, "cloudflare_llama_model", "@cf/meta/llama-3.2-3b-instruct")
    monkeypatch.setattr(
        service.httpx,
        "post",
        lambda *args, **kwargs: FakeResponse(
            200,
            {
                "success": True,
                "result": {
                    "response": (
                        "WHAT IS WRONG:\n"
                        "Telnet management access is enabled.\n"
                        "WHY IT MATTERS:\n"
                        "The supplied finding shows unencrypted remote management access.\n"
                        "HOW TO FIX:\n"
                        "Disable Telnet if it is not required.\n"
                        "VERIFICATION:\n"
                        "Re-run the NetGuard scan and confirm the finding no longer appears."
                    )
                },
            },
        ),
    )

    result = service.generate_cloudflare_llama_explanation(_finding())

    assert result["provider"] == "Cloudflare Workers AI"
    assert result["model"] == "@cf/meta/llama-3.2-3b-instruct"
    assert result["title"] == "Telnet is enabled"
    assert result["severity"] == "High"
    assert "WHAT IS WRONG:" in result["ai_explanation"]
    assert "VERIFICATION:" in result["ai_explanation"]
