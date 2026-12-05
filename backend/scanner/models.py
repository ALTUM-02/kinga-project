import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


class Scan(models.Model):
    KIND_CHOICES = [
        ("email", "Email"), ("sms", "SMS"), ("link", "Link"),
        ("qr", "QR code"), ("app", "App"), ("file", "File"),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.CASCADE, related_name="scans")
    client_id = models.CharField(max_length=64, blank=True, db_index=True,
                                 help_text="Anonymous browser id, so history works before sign-in")
    kind = models.CharField(max_length=10, choices=KIND_CHOICES, db_index=True)
    label = models.CharField(max_length=200)
    risk = models.PositiveSmallIntegerField()
    verdict = models.CharField(max_length=30)
    summary = models.CharField(max_length=200, blank=True)
    findings = models.JSONField(default=list)
    meta = models.JSONField(default=list)
    categories = models.JSONField(default=list)
    tips = models.JSONField(default=list)
    highlights = models.JSONField(default=list)
    evidence = models.TextField(blank=True)
    live = models.BooleanField(default=False, help_text="Live threat-intel lookups were run")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "-created_at"], name="scanner_sca_user_id_6c0f2e_idx"),
            models.Index(fields=["client_id", "-created_at"], name="scanner_sca_client__9a1b3d_idx"),
        ]

    def __str__(self):
        return f"{self.get_kind_display()} · {self.risk}% · {self.label[:40]}"


class ApiToken(models.Model):
    """Bearer token for the GraphQL API. Only a SHA-256 hash of the token is stored."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="api_tokens")
    key_hash = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    last_used_at = models.DateTimeField(null=True, blank=True)

    @staticmethod
    def hash(raw: str) -> str:
        return hashlib.sha256(raw.encode()).hexdigest()

    @classmethod
    def issue(cls, user) -> str:
        raw = secrets.token_urlsafe(32)
        cls.objects.create(user=user, key_hash=cls.hash(raw),
                           expires_at=timezone.now() + timedelta(days=getattr(settings, "KINGA_TOKEN_DAYS", 30)))
        return raw

    def __str__(self):
        return f"Token for {self.user} (expires {self.expires_at:%Y-%m-%d})"
