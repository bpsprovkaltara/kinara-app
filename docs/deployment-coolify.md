# Deploy Kinara to Coolify

This is an operator checklist. None of these steps runs automatically from a laptop or CI.

## Application resource

- **Provisioning status:** Kinara is not yet provisioned as an application/service in the BPS Kaltara Coolify team. When creating the resource, record its Coolify resource name/UUID here so future automation can target it directly without scanning all team apps.
- Select **Dockerfile** as the build pack; deploy only commits that pass all quality gates.
- Application port: `3000`; readiness path: `GET /api/health`.
- Mount persistent storage at `/app/data/uploads`. Confirm container UID `1001` can write before upload smoke tests.
- `scripts/docker-entrypoint.sh` applies migrations on container start using `prisma migrate deploy` with retries, including first deployment to an empty database.
- Build production from `Dockerfile`. PostgreSQL can be a Coolify-managed resource or Compose `production` profile service; do not expose its port publicly.

## Required environment

Use Coolify secret storage, not the repository. Production URLs must use HTTPS.

```dotenv
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<database>
REDIS_URL=redis://<host>:6379/0
AUTH_SECRET=<random-minimum-32-bytes>
NEXTAUTH_SECRET=<same-value-as-AUTH_SECRET>
AUTH_URL=https://<domain>
NEXTAUTH_URL=https://<domain>
# Google sign-in (optional; the button appears only when both are set)
AUTH_GOOGLE_ID=<oauth-web-client-id>
AUTH_GOOGLE_SECRET=<oauth-web-client-secret>
# Optional: require this Google Workspace domain (hd claim)
ALLOWED_GOOGLE_HD=bps.go.id
NEXT_PUBLIC_APP_URL=https://<domain>
CRON_SECRET=<random-secret>
FIREBASE_SERVICE_ACCOUNT=<base64-service-account-json>
UPLOAD_DIR=/app/data/uploads
UPLOAD_QUOTA_BYTES=104857600
# KIPAPP Chromium extension (public build-time + runtime client config)
NEXT_PUBLIC_KIPAPP_EXTENSION_ID=<32-char-chrome-web-store-extension-id>
NEXT_PUBLIC_KIPAPP_EXTENSION_INSTALL_URL=https://chromewebstore.google.com/detail/<extension-id>
NEXT_PUBLIC_KIPAPP_MIN_EXTENSION_VERSION=0.1.0
NEXT_PUBLIC_KIPAPP_URL=https://kipapp.bps.go.id
```

### Google sign-in

Google sign-in only signs in pegawai who already exist in Kinara with an active user and an `AKTIF` pegawai; it never creates accounts, and roles still come from `Pegawai.role`. Password login stays. Add `https://<domain>/api/auth/callback/google` as an authorised redirect URI on the OAuth Web client, with scopes `openid`, `email` and `profile`. Set `ALLOWED_GOOGLE_HD` only after confirming that bps.go.id addresses are Google Workspace accounts; otherwise leave it empty and pegawai whose Kinara email is a Google account can use the button.

## Scheduled tasks

Enable the scheduler only after migration, readiness, login, FCM and upload-volume checks pass. Do not embed secrets in stored commands when Coolify can expand environment variables.

Deadline, every 15 minutes (`*/15 * * * *`):

```sh
curl --fail --silent --show-error --request POST \
  --header "x-cron-secret: $CRON_SECRET" \
  "https://<domain>/api/v1/cron/notifikasi/deadline"
```

Orphaned staged-upload cleanup, hourly (`17 * * * *`):

```sh
curl --fail --silent --show-error --request POST \
  --header "x-cron-secret: $CRON_SECRET" \
  "https://<domain>/api/v1/cron/uploads/cleanup"
```

Cleanup removes unclaimed staged uploads after 24 hours. Schedule it separately from deadlines so storage failures do not block notifications.

Configure existing assignment cron endpoints as separate tasks with the same header: `open-cycles`, `release-scheduled`, `close-cycles`, and `auto-assess` under `/api/v1/cron/penugasan/`. Choose business schedules manually and keep failure and retry separate from deadline tasks.

## Backup, smoke test, and rollback

1. Schedule encrypted PostgreSQL backups on separate storage.
2. Test restoration to a temporary database and check migrations and important row counts.
3. Smoke-test `/api/health`, web/mobile login, `/auth/me`, activity/team/RK reads, photo and PDF upload, authorized download, FCM and manual cron.
4. Record the immutable image tag and migrations for every release.
5. If the schema remains compatible, roll back to the previous image. Otherwise stop traffic and follow the tested restore/migration runbook; never run `migrate reset` in production.
