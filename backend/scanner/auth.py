"""Bearer-token authentication, anonymous client ids and rate limiting."""
import re

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone
from graphql import GraphQLError

from .models import ApiToken

CLIENT_ID_RE = re.compile(r"^[A-Za-z0-9-]{8,64}$")


class TokenAuthMiddleware:
    """Sets request.user from an ``Authorization: Bearer <token>`` header."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        header = request.META.get("HTTP_AUTHORIZATION", "")
        if header.startswith("Bearer "):
            raw = header[7:].strip()
            tok = ApiToken.objects.select_related("user").filter(key_hash=ApiToken.hash(raw)).first()
            if tok and tok.expires_at > timezone.now() and tok.user.is_active:
                request.user = tok.user
                request.api_token = tok
                if not tok.last_used_at or (timezone.now() - tok.last_used_at).total_seconds() > 300:
                    ApiToken.objects.filter(pk=tok.pk).update(last_used_at=timezone.now())
        return self.get_response(request)


def client_id(request) -> str:
    cid = request.META.get("HTTP_X_CLIENT_ID", "")
    return cid if CLIENT_ID_RE.match(cid) else ""


def client_ip(request) -> str:
    fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return fwd.split(",")[0].strip() if fwd else request.META.get("REMOTE_ADDR", "unknown")


def rate_limit(request, bucket: str = "scan") -> None:
    limit = getattr(settings, "KINGA_RATE_LIMIT_PER_MIN", 60)
    key = f"rl:{bucket}:{client_ip(request)}"
    added = cache.add(key, 1, timeout=60)
    try:
        count = 1 if added else cache.incr(key)
    except ValueError:  # key expired between add and incr
        cache.set(key, 1, timeout=60)
        count = 1
    if count > limit:
        raise GraphQLError("Too many requests — please wait a minute and try again.")
