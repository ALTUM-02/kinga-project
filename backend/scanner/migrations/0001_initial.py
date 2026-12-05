import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Scan",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("client_id", models.CharField(blank=True, db_index=True, help_text="Anonymous browser id, so history works before sign-in", max_length=64)),
                ("kind", models.CharField(choices=[("email", "Email"), ("sms", "SMS"), ("link", "Link"), ("qr", "QR code"), ("app", "App"), ("file", "File")], db_index=True, max_length=10)),
                ("label", models.CharField(max_length=200)),
                ("risk", models.PositiveSmallIntegerField()),
                ("verdict", models.CharField(max_length=30)),
                ("summary", models.CharField(blank=True, max_length=200)),
                ("findings", models.JSONField(default=list)),
                ("meta", models.JSONField(default=list)),
                ("categories", models.JSONField(default=list)),
                ("tips", models.JSONField(default=list)),
                ("highlights", models.JSONField(default=list)),
                ("evidence", models.TextField(blank=True)),
                ("live", models.BooleanField(default=False, help_text="Live threat-intel lookups were run")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("user", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="scans", to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="ApiToken",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("key_hash", models.CharField(max_length=64, unique=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("expires_at", models.DateTimeField()),
                ("last_used_at", models.DateTimeField(blank=True, null=True)),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="api_tokens", to=settings.AUTH_USER_MODEL)),
            ],
        ),
        migrations.AddIndex(
            model_name="scan",
            index=models.Index(fields=["user", "-created_at"], name="scanner_sca_user_id_6c0f2e_idx"),
        ),
        migrations.AddIndex(
            model_name="scan",
            index=models.Index(fields=["client_id", "-created_at"], name="scanner_sca_client__9a1b3d_idx"),
        ),
    ]
