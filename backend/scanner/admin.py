from django.contrib import admin

from .models import ApiToken, Scan


@admin.register(Scan)
class ScanAdmin(admin.ModelAdmin):
    list_display = ("created_at", "kind", "risk", "verdict", "label", "user", "live")
    list_filter = ("kind", "verdict", "live", "created_at")
    search_fields = ("label", "user__username", "client_id")
    readonly_fields = ("created_at",)
    date_hierarchy = "created_at"


@admin.register(ApiToken)
class ApiTokenAdmin(admin.ModelAdmin):
    list_display = ("user", "created_at", "expires_at", "last_used_at")
    readonly_fields = ("key_hash", "created_at", "last_used_at")
    search_fields = ("user__username",)
