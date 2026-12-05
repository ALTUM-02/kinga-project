"""GraphQL API for Kinga: analyses, history, stats and token auth."""
import base64
import binascii
import re

import graphene
from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Avg, Count, Q
from graphene_django import DjangoObjectType
from graphql import GraphQLError

from .auth import client_id, rate_limit
from .engines import PERMS, analyze
from .models import ApiToken, Scan

User = get_user_model()
MAX_TEXT = 200_000


# ------------------------------------------------------------------ types
class FindingType(graphene.ObjectType):
    weight = graphene.Int(required=True)
    title = graphene.String(required=True)
    detail = graphene.String(required=True)
    tip = graphene.String(required=True)
    category = graphene.String(required=True)


class MetaItemType(graphene.ObjectType):
    label = graphene.String(required=True)
    value = graphene.String(required=True)


class CategoryScoreType(graphene.ObjectType):
    name = graphene.String(required=True)
    score = graphene.Int(required=True)


class ScanType(DjangoObjectType):
    findings = graphene.List(graphene.NonNull(FindingType), required=True)
    meta = graphene.List(graphene.NonNull(MetaItemType), required=True)
    categories = graphene.List(graphene.NonNull(CategoryScoreType), required=True)
    tips = graphene.List(graphene.NonNull(graphene.String), required=True)
    highlights = graphene.List(graphene.NonNull(graphene.String), required=True)
    kind = graphene.String(required=True)

    class Meta:
        model = Scan
        fields = ("id", "label", "risk", "verdict", "summary", "evidence", "live", "created_at")

    def resolve_findings(self, info):
        del info
        return self.findings

    def resolve_meta(self, info):
        del info
        return self.meta

    def resolve_categories(self, info):
        del info
        return self.categories

    def resolve_tips(self, info):
        del info
        return self.tips

    def resolve_highlights(self, info):
        del info
        return self.highlights

    def resolve_kind(self, info):
        del info
        return self.kind


class UserType(DjangoObjectType):
    class Meta:
        model = User
        fields = ("id", "username", "email", "date_joined")


class KindCountType(graphene.ObjectType):
    kind = graphene.String(required=True)
    count = graphene.Int(required=True)


class StatsType(graphene.ObjectType):
    total = graphene.Int(required=True)
    high_risk = graphene.Int(required=True)
    average_risk = graphene.Int(required=True)
    by_kind = graphene.List(graphene.NonNull(KindCountType), required=True)
    trend = graphene.List(graphene.NonNull(graphene.Int), required=True)
    last_scan_at = graphene.DateTime()


class PermissionType(graphene.ObjectType):
    id = graphene.String(required=True)
    label = graphene.String(required=True)


class ScanPage(graphene.ObjectType):
    total = graphene.Int(required=True)
    items = graphene.List(graphene.NonNull(ScanType), required=True)


# ------------------------------------------------------------------ helpers
def owner_q(request) -> Q | None:
    if request.user.is_authenticated:
        return Q(user=request.user)
    cid = client_id(request)
    return Q(user__isnull=True, client_id=cid) if cid else None


def owned_scans(request):
    q = owner_q(request)
    return Scan.objects.filter(q) if q is not None else Scan.objects.none()


def run_scan(info, kind: str, payload: dict, label: str, live: bool = False) -> Scan:
    request = info.context
    rate_limit(request)
    live = bool(live and settings.KINGA_LIVE_INTEL)
    res = analyze(kind, payload, live=live,
                  safe_browsing_key=settings.GOOGLE_SAFE_BROWSING_KEY, virustotal_key=settings.VIRUSTOTAL_API_KEY)
    return Scan.objects.create(
        user=request.user if request.user.is_authenticated else None,
        client_id=client_id(request),
        kind=kind,
        label=(label or "").replace("\n", " ").strip()[:200] or kind,
        risk=res.risk,
        verdict=res.verdict,
        summary=res.summary,
        findings=[f.to_dict() for f in res.findings],
        meta=[{"label": k, "value": str(v)} for k, v in res.meta if v not in (None, "")],
        categories=[{"name": n, "score": s} for n, s in res.categories],
        tips=res.tips,
        highlights=list(dict.fromkeys(h for h in res.highlights if h and len(h.strip()) > 1))[:40],
        evidence=(res.text or "")[:2500],
        live=live,
    )


def check_text(value: str, name: str) -> str:
    if not value or not value.strip():
        raise GraphQLError(f"{name} is required.")
    if len(value) > MAX_TEXT:
        raise GraphQLError(f"{name} is too long.")
    return value


# ------------------------------------------------------------------ queries
class Query(graphene.ObjectType):
    me = graphene.Field(UserType)
    scans = graphene.Field(ScanPage, required=True, kind=graphene.String(), search=graphene.String(),
                           limit=graphene.Int(default_value=30), offset=graphene.Int(default_value=0))
    scan = graphene.Field(ScanType, id=graphene.ID(required=True))
    stats = graphene.Field(StatsType, required=True)
    app_permissions = graphene.List(graphene.NonNull(PermissionType), required=True)

    def resolve_me(self, info):
        u = info.context.user
        return u if u.is_authenticated else None

    def resolve_scans(self, info, kind=None, search=None, limit=30, offset=0):
        qs = owned_scans(info.context)
        if kind:
            qs = qs.filter(kind=kind)
        if search:
            qs = qs.filter(Q(label__icontains=search) | Q(verdict__icontains=search))
        limit = max(1, min(limit, 100))
        return ScanPage(total=qs.count(), items=list(qs[offset: offset + limit]))

    def resolve_scan(self, info, id):
        return owned_scans(info.context).filter(pk=id).first()

    def resolve_stats(self, info):
        qs = owned_scans(info.context)
        agg = qs.aggregate(total=Count("id"), avg=Avg("risk"), high=Count("id", filter=Q(risk__gte=70)))
        by_kind = [KindCountType(kind=r["kind"], count=r["n"]) for r in qs.values("kind").annotate(n=Count("id")).order_by("-n")]
        recent = list(qs.values_list("risk", "created_at")[:20])
        return StatsType(
            total=agg["total"] or 0, high_risk=agg["high"] or 0, average_risk=round(agg["avg"] or 0),
            by_kind=by_kind, trend=[r for r, _ in reversed(recent)], last_scan_at=recent[0][1] if recent else None,
        )

    def resolve_app_permissions(self, info):
        del info
        return [PermissionType(id=p[0], label=p[1]) for p in PERMS]


# ------------------------------------------------------------------ analyses
class AnalyzeEmail(graphene.Mutation):
    class Arguments:
        raw = graphene.String(required=True)
        live = graphene.Boolean(default_value=False)

    scan = graphene.Field(ScanType, required=True)

    def mutate(self, info, raw, live=False):
        check_text(raw, "Email")
        subject = re.search(r"^Subject:\s*(.*)$", raw, re.I | re.M)
        return AnalyzeEmail(scan=run_scan(info, "email", {"raw": raw}, subject.group(1) if subject else raw.strip()[:90], live))


class AnalyzeSms(graphene.Mutation):
    class Arguments:
        text = graphene.String(required=True)
        sender = graphene.String(default_value="")
        live = graphene.Boolean(default_value=False)

    scan = graphene.Field(ScanType, required=True)

    def mutate(self, info, text, sender="", live=False):
        check_text(text, "Message")
        return AnalyzeSms(scan=run_scan(info, "sms", {"text": text, "sender": (sender or "")[:60]}, text, live))


class AnalyzeLink(graphene.Mutation):
    class Arguments:
        url = graphene.String(required=True)
        live = graphene.Boolean(default_value=False)

    scan = graphene.Field(ScanType, required=True)

    def mutate(self, info, url, live=False):
        check_text(url, "Link")
        if len(url) > 4000:
            raise GraphQLError("Link is too long.")
        return AnalyzeLink(scan=run_scan(info, "link", {"url": url}, url.strip(), live))


class AnalyzeQr(graphene.Mutation):
    class Arguments:
        content = graphene.String(required=True)
        live = graphene.Boolean(default_value=False)

    scan = graphene.Field(ScanType, required=True)

    def mutate(self, info, content, live=False):
        check_text(content, "QR content")
        return AnalyzeQr(scan=run_scan(info, "qr", {"content": content}, content.strip(), live))


class AppInput(graphene.InputObjectType):
    name = graphene.String(default_value="")
    package = graphene.String(default_value="")
    developer = graphene.String(default_value="")
    category = graphene.String(default_value="other")
    source = graphene.String(default_value="play")
    downloads = graphene.Int()
    rating = graphene.Float()
    permissions = graphene.List(graphene.NonNull(graphene.String), default_value=[])


class AnalyzeApp(graphene.Mutation):
    class Arguments:
        input = AppInput(required=True)

    scan = graphene.Field(ScanType, required=True)

    def mutate(self, info, input):
        data = {k: input.get(k) for k in ("name", "package", "developer", "category", "source", "downloads", "rating", "permissions")}
        data = {k: v for k, v in data.items() if v is not None}
        if not (data.get("name") or data.get("package") or data.get("permissions")):
            raise GraphQLError("Enter at least the app name, package or permissions.")
        valid = {p[0] for p in PERMS}
        data["permissions"] = [p for p in data.get("permissions", []) if p in valid]
        return AnalyzeApp(scan=run_scan(info, "app", data, data.get("name") or data.get("package", "")))


class AnalyzeFile(graphene.Mutation):
    class Arguments:
        name = graphene.String(required=True)
        content_base64 = graphene.String(required=True)
        live = graphene.Boolean(default_value=False)

    scan = graphene.Field(ScanType, required=True)

    def mutate(self, info, name, content_base64, live=False):
        try:
            data = base64.b64decode(content_base64.split(",")[-1], validate=False)
        except (binascii.Error, ValueError):
            raise GraphQLError("The file could not be decoded.")
        if len(data) > settings.KINGA_MAX_UPLOAD_MB * 1024 * 1024:
            raise GraphQLError(f"Files up to {settings.KINGA_MAX_UPLOAD_MB} MB can be scanned.")
        name = (name or "file")[:180]
        return AnalyzeFile(scan=run_scan(info, "file", {"name": name, "data": data}, name, live))


class DeleteScan(graphene.Mutation):
    class Arguments:
        id = graphene.ID(required=True)

    ok = graphene.Boolean(required=True)

    def mutate(self, info, id):
        n, _ = owned_scans(info.context).filter(pk=id).delete()
        return DeleteScan(ok=n > 0)


class ClearHistory(graphene.Mutation):
    deleted = graphene.Int(required=True)

    def mutate(self, info):
        n, _ = owned_scans(info.context).delete()
        return ClearHistory(deleted=n)


# ------------------------------------------------------------------ auth
class AuthPayload(graphene.ObjectType):
    token = graphene.String(required=True)
    user = graphene.Field(UserType, required=True)
    claimed_scans = graphene.Int(required=True)


def _claim(request, user) -> int:
    cid = client_id(request)
    return Scan.objects.filter(user__isnull=True, client_id=cid).update(user=user) if cid else 0


class Register(graphene.Mutation):
    class Arguments:
        username = graphene.String(required=True)
        email = graphene.String(default_value="")
        password = graphene.String(required=True)

    Output = AuthPayload

    def mutate(self, info, username, password, email=""):
        rate_limit(info.context, "auth")
        username = username.strip()
        if not username or len(username) > 150:
            raise GraphQLError("Choose a username.")
        if User.objects.filter(username__iexact=username).exists():
            raise GraphQLError("That username is taken.")
        candidate = User(username=username, email=email.strip())
        try:
            validate_password(password, user=candidate)
        except ValidationError as e:
            raise GraphQLError(" ".join(e.messages))
        with transaction.atomic():
            user = User.objects.create_user(username=username, email=email.strip(), password=password)
            claimed = _claim(info.context, user)
            token = ApiToken.issue(user)
        return AuthPayload(token=token, user=user, claimed_scans=claimed)


class Login(graphene.Mutation):
    class Arguments:
        username = graphene.String(required=True)
        password = graphene.String(required=True)

    Output = AuthPayload

    def mutate(self, info, username, password):
        rate_limit(info.context, "auth")
        user = authenticate(info.context, username=username.strip(), password=password)
        if not user:
            raise GraphQLError("Wrong username or password.")
        claimed = _claim(info.context, user)
        return AuthPayload(token=ApiToken.issue(user), user=user, claimed_scans=claimed)


class Logout(graphene.Mutation):
    ok = graphene.Boolean(required=True)

    def mutate(self, info):
        tok = getattr(info.context, "api_token", None)
        if tok:
            tok.delete()
        return Logout(ok=True)


class Mutation(graphene.ObjectType):
    analyze_email = AnalyzeEmail.Field()
    analyze_sms = AnalyzeSms.Field()
    analyze_link = AnalyzeLink.Field()
    analyze_qr = AnalyzeQr.Field()
    analyze_app = AnalyzeApp.Field()
    analyze_file = AnalyzeFile.Field()
    delete_scan = DeleteScan.Field()
    clear_history = ClearHistory.Field()
    register = Register.Field()
    login = Login.Field()
    logout = Logout.Field()
