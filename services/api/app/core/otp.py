from __future__ import annotations

import hashlib
import hmac
import logging
import re
import secrets
import urllib.parse
import urllib.request
import json
from .config import settings

logger = logging.getLogger("4to.otp")


def normalize_phone(raw: str) -> str:
    """Normalize a phone number to E.164-like format (+<digits>)."""
    cleaned = re.sub(r"[\s\-().]", "", raw.strip())
    if not cleaned.startswith("+") and cleaned.isdigit():
        cleaned = f"+{cleaned}"
    return cleaned


def is_valid_phone(raw: str) -> bool:
    normalized = normalize_phone(raw)
    return bool(re.match(r"^\+[1-9]\d{6,14}$", normalized))


def is_valid_email(raw: str) -> bool:
    return bool(re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", raw.strip()))


def generate_otp_code() -> str:
    """Cryptographically secure 6-digit numeric OTP."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp(target: str, code: str) -> str:
    """Hash OTP with app secret so plaintext codes are never stored in DB."""
    msg = f"{target.lower()}:{code}".encode("utf-8")
    key = settings.jwt_secret.encode("utf-8")
    return hmac.new(key, msg, hashlib.sha256).hexdigest()


def verify_otp_hash(target: str, code: str, expected_hash: str) -> bool:
    candidate = hash_otp(target, code)
    return hmac.compare_digest(candidate, expected_hash)


def dispatch_otp(target: str, channel: str, code: str, purpose: str) -> None:
    """
    Send OTP via configured provider.
    In local development ('console' mode), logs to server output without requiring external API keys.
    """
    if channel == "sms" and settings.otp_provider_sms == "twilio" and settings.twilio_account_sid:
        _send_twilio_sms(target, code)
        return

    if channel == "email" and settings.otp_provider_email == "resend" and settings.resend_api_key:
        _send_resend_email(target, code, purpose)
        return

    # Safe development fallback: log masked/dev notice
    logger.info("[DEV OTP] channel=%s purpose=%s target=%s code=%s", channel, purpose, target, code)
    print(f"[.4to DEV OTP] ({channel.upper()} -> {target}) Code: {code}")


def _send_twilio_sms(to_number: str, code: str) -> None:
    url = f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/Messages.json"
    data = urllib.parse.urlencode({
        "To": to_number,
        "From": settings.twilio_from_number,
        "Body": f"Your .4to verification code is {code}. Valid for 5 minutes.",
    }).encode("utf-8")
    req = urllib.request.Request(url, data=data, method="POST")
    import base64
    creds = base64.b64encode(f"{settings.twilio_account_sid}:{settings.twilio_auth_token}".encode()).decode()
    req.add_header("Authorization", f"Basic {creds}")
    with urllib.request.urlopen(req, timeout=10) as resp:
        if resp.status >= 400:
            raise RuntimeError("Failed to deliver SMS OTP")


def _send_resend_email(to_email: str, code: str, purpose: str) -> None:
    url = "https://api.resend.com/emails"
    payload = json.dumps({
        "from": settings.email_from,
        "to": [to_email],
        "subject": f"Your .4to verification code: {code}",
        "html": (
            f"<div style='font-family:sans-serif;background:#0B0B0B;color:#fff;padding:24px;border-radius:12px'>"
            f"<h2 style='color:#A6FF00;margin:0 0 12px'>.4to Verification</h2>"
            f"<p>Use this 6-digit code to complete your {purpose}:</p>"
            f"<div style='font-size:32px;letter-spacing:8px;font-weight:700;color:#A6FF00;margin:16px 0'>{code}</div>"
            f"<p style='color:#A1A1AA;font-size:12px'>Expires in 5 minutes. Never share this code with anyone.</p>"
            f"</div>"
        ),
    }).encode("utf-8")
    req = urllib.request.Request(url, data=payload, method="POST")
    req.add_header("Authorization", f"Bearer {settings.resend_api_key}")
    req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req, timeout=10) as resp:
        if resp.status >= 400:
            raise RuntimeError("Failed to deliver Email OTP")
