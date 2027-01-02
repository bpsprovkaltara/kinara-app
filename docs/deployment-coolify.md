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
# Accounts SSO (optional; only the literal "true" turns it on, then the other three are required)
ACCOUNTS_SSO_ENABLED=false
ACCOUNTS_URL=https://<accounts-domain>
ACCOUNTS_CLIENT_ID=kinara
ACCOUNTS_CLIENT_SECRET=<client-secret>
# Web password policy while SSO is on: "true" (transition default) or "emergency_only" (non-Menara local admins only)
ACCOUNTS_ALLOW_PASSWORD_LOGIN=true
NEXT_PUBLIC_APP_URL=https://<domain>
CRON_SECRET=<random-secret>
FIREBASE_SERVICE_ACCOUNT=<base64-service-account-json>
# WhatsApp through new-reminder (optional; feature stays off unless all three are set)
NEW_REMINDER_BASE_URL=https://<new-reminder-host>
NEW_REMINDER_API_KEY=<nrk_... app key>
NEW_REMINDER_WEBHOOK_SECRET=<whsec_... of the same app>
UPLOAD_DIR=/app/data/uploads
UPLOAD_QUOTA_BYTES=104857600
# KIPAPP Chromium extension (public build-time + runtime client config)
NEXT_PUBLIC_KIPAPP_EXTENSION_ID=<32-char-chrome-web-store-extension-id>
NEXT_PUBLIC_KIPAPP_EXTENSION_INSTALL_URL=https://chromewebstore.google.com/detail/<extension-id>
# Raise only after that version is published in the Chrome Web Store
NEXT_PUBLIC_KIPAPP_MIN_EXTENSION_VERSION=0.2.0
NEXT_PUBLIC_KIPAPP_URL=https://kipapp.bps.go.id
# Sinkron SKP (server only): off, all, or a comma-separated list of pilot NIPs (18 digits)
KIPAPP_SKP_SYNC=off
# Kirim Pelaksanaan, RK Tambahan and IKI, which write to KIPAPP (server only): same values, needs KIPAPP_SKP_SYNC too.
# Keep off until the trial in extension/README.md has passed.
KIPAPP_KIRIM=off
# Google Drive for bukti dukung (optional; feature stays off unless all three are set)
GOOGLE_DRIVE_CLIENT_ID=<oauth-web-client-id>
GOOGLE_DRIVE_CLIENT_SECRET=<oauth-web-client-secret>
GOOGLE_TOKEN_ENC_KEY=<openssl rand -base64 32>
# Optional override; defaults to ${AUTH_URL}/api/v1/google-drive/callback
GOOGLE_DRIVE_REDIRECT_URI=https://<domain>/api/v1/google-drive/callback
# Kotak Masuk (optional; off unless host and key are set)
MAIL_IMAP_HOST=<imap-host-kantor>
MAIL_IMAP_PORT=993
MAIL_CRED_ENC_KEY=<openssl rand -base64 32>
MAIL_ALLOWED_DOMAIN=bps.go.id
MAIL_WEBMAIL_URL=https://<webmail-kantor>
```

### First account

A new production database has no accounts, and the seed refuses production databases. After the first healthy deployment, create the first Super Admin once from **Terminal** on the application resource in Coolify:

```sh
bun run super-admin:create
```

It asks for NIP, name, login email, satker and password (the password is not displayed and is stored only as a bcrypt hash). Type the NIP exactly as it is recorded in Menara: the Menara sync matches pegawai by NIP and then replaces the temporary jabatan and golongan. If the NIP is already registered, the command promotes that pegawai and replaces the password instead of creating a second record.

The command refuses to run while an active Super Admin exists; further ones are appointed on the Pegawai page. If no Super Admin can sign in any more, for example because Menara marked the only one as inactive, run the same command again with their NIP. See [ADR 0013](decisions/0013-role-super-admin.md).

### Inactive accounts from earlier Menara syncs

New pegawai from the Menara sync get an active account, and their employment status decides whether they can sign in. Accounts created by earlier syncs may still be inactive. List them once from **Terminal**:

```sh
bun run accounts:inactive
```

The command only reads. It lists inactive accounts of `AKTIF` and `CUTI` pegawai linked to Menara. An inactive account may also have been switched off on purpose, so review each one and activate it on the Pegawai page.

### Google sign-in

Google sign-in only signs in pegawai who already exist in Kinara with an active user and an `AKTIF` or `CUTI` pegawai; it never creates accounts, and roles still come from `Pegawai.role`. Password login stays. Add `https://<domain>/api/auth/callback/google` as an authorised redirect URI on the OAuth Web client, with scopes `openid`, `email` and `profile`. Set `ALLOWED_GOOGLE_HD` only after confirming that bps.go.id addresses are Google Workspace accounts; otherwise leave it empty and pegawai whose Kinara email is a Google account can use the button.

### Accounts SSO

`ACCOUNTS_SSO_ENABLED=true` adds the `accounts` OpenID Connect provider, switches `/login` to the SSO-first view, and turns direct Google sign-in off even while `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` stay set. `ACCOUNTS_URL` has no trailing slash. Register `https://<domain>/api/auth/callback/accounts` as the return address and `https://<domain>/login` as the post-logout address in Accounts. Redeploy (recreate the container) after changing the switch; `docker restart` keeps the old value. Turning it on signs every web user out once: session cookies issued while it was off are rejected, so each person signs in again (mobile login and Bearer tokens do not change).

While SSO is on, the local email/password form sits behind **Akses admin darurat** (`/login?local=1`). Every successful web password sign-in while SSO is active writes an `emergency_local_login` entry to `activity_logs` (without passwords or extra PII). **Prepare the break-glass account before cutover:** have at least one active Super Admin with a known password whose pegawai has no `menaraPegawaiId`, and test it at `/login?local=1`. Its NIP must not exist in Menara, because the sync links pegawai by NIP and a linked account is rejected under `emergency_only`. Test it again before setting that value.

Set `ACCOUNTS_ALLOW_PASSWORD_LOGIN=emergency_only` once cutover settles to reject web password sign-in for Menara-linked pegawai while keeping local break-glass accounts working (mobile `POST /api/v1/auth/login` is unchanged). Any value other than `true`, empty, or `emergency_only` fails closed.

**Rollback and password reset:** turning `ACCOUNTS_SSO_ENABLED=false` returns `/login` to the full local form and keeps open SSO sessions valid until their own 12-hour limit, **but does not give usable passwords to accounts created automatically by the Menara sync** (they hold random passwords unknown to the pegawai). Before rolling back SSO, reset passwords for affected pegawai from the **Pegawai** page (`PATCH /api/v1/pegawai/[id]/reset-password`, requires Kepala, Bagian Umum, or Super Admin). Use the break-glass account above if no other admin can sign in. `bun run super-admin:create` is not a way out: it refuses to run while any active Super Admin exists, even one whose password nobody knows.

### Google Drive for bukti dukung

The Drive upload is off until `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET` and a valid 32-byte `GOOGLE_TOKEN_ENC_KEY` are set and the redirect URI is HTTPS. Once it is on, pegawai must connect Drive before uploading a file as bukti dukung; pasted links still work without it. Before enabling it in production:

- In Google Cloud, enable the Google Drive API and create an OAuth **Web application** client whose authorised redirect URI is exactly `https://<domain>/api/v1/google-drive/callback`.
- Configure the consent screen with the `openid`, `email` and `https://www.googleapis.com/auth/drive.file` scopes only, and **publish it to production**. In Testing status Google limits the app to listed test users and expires Drive refresh tokens after 7 days.
- Keep `GOOGLE_TOKEN_ENC_KEY` stable. Rotating it makes stored Drive connections unreadable; affected pegawai see "Sambungkan ulang" and reconnect.
- Drive access is revoked automatically once a pegawai can no longer sign in (account off, status other than `AKTIF`/`CUTI`, or deleted), right after changes on the Pegawai page and after every Menara sync. Reactivated pegawai must connect Drive again.
- One Google account serves one pegawai. Before the first deploy with migration `20270101090000_google_drive_satu_akun_satu_pegawai`, count shared accounts with this read-only query. The migration keeps the newest connection of each shared account and closes the others in Kinara only, so those pegawai must connect another account; tell them beforehand if `connections_to_close` is not 0.

  ```sql
  SELECT COUNT(*) AS shared_accounts, COALESCE(SUM(n - 1), 0) AS connections_to_close
  FROM (
    SELECT COUNT(*) AS n FROM google_drive_connection
    WHERE deleted_at IS NULL GROUP BY google_sub HAVING COUNT(*) > 1
  ) AS shared;
  ```
- Smoke test: connect Drive from the bukti dukung drawer on `/task`, upload one file, open the saved link in a private window (it must open as view-only), delete the bukti with **Hapus** (the file must disappear from Drive), then press **Putuskan**.

See [ADR 0009](decisions/0009-bukti-dukung-di-google-drive-pegawai.md).

### Kotak Masuk (IMAP, read-only)

Kinara connects outbound to the office IMAP server (TLS, port 993 by default), so Cloudflare Tunnel needs no change. Before enabling it:

- Confirm with the mail admin that IMAP over TLS is allowed from the Kinara server and whether accounts lock after failed logins.
- Confirm whether the mailbox password is the same as the BPS SSO password. Kinara stores it encrypted with `MAIL_CRED_ENC_KEY`; anyone with both the database and that key can read it.
- Keep `MAIL_CRED_ENC_KEY` stable and separate from `GOOGLE_TOKEN_ENC_KEY`. Rotating it makes stored connections unreadable; pegawai see "Hubungkan ulang".
- Smoke test: open `/kotak-masuk`, connect one mailbox, open one message, download one attachment, then press **Putuskan**.

See [ADR 0011](decisions/0011-kotak-masuk-imap-hanya-baca.md).

### WhatsApp through new-reminder

In new-reminder, create an app profile for Kinara whose default callback URL is `https://<domain>/api/webhook/new-reminder`, then set its key and `whsec_` secret here. Without the callback URL, accepted messages show up after four hours as "Belum ada kabar hasil". Smoke test: delegate an activity to a pegawai without the Android app, and check that `/integrasi/whatsapp` (Super Admin) stays empty. See [ADR 0014](decisions/0014-notifikasi-whatsapp-lewat-new-reminder.md).

## Scheduled tasks

Enable the scheduler only after migration, readiness, login, FCM and upload-volume checks pass. Do not embed secrets in stored commands when Coolify can expand environment variables.

Deadline, every 15 minutes (`*/15 * * * *`):

```sh
curl --fail --silent --show-error --request POST \
  --header "x-cron-secret: $CRON_SECRET" \
  "https://<domain>/api/v1/cron/notifikasi/deadline"
```

WhatsApp retry, every 5 minutes (`*/5 * * * *`), only when new-reminder is configured:

```sh
curl --fail --silent --show-error --request POST \
  --header "x-cron-secret: $CRON_SECRET" \
  "https://<domain>/api/v1/cron/notifikasi/whatsapp"
```

Menara sync, every 10 minutes (`*/10 * * * *`), plus a daily full comparison (`30 17 * * *`, 01:30 WITA) with `?mode=snapshot` added to the address:

```sh
curl --fail-with-body --silent --show-error --request POST \
  --header "x-cron-secret: $CRON_SECRET" \
  "http://127.0.0.1:3000/api/v1/cron/integrations/menara"
```

A pegawai that cannot be synced (unmapped satker, conflicting NIP or email) is skipped and listed on the Pegawai page; everyone else continues. The daily comparison clears the entry after the cause is fixed. The first full sync still requires every satker to be mapped.

Orphaned staged-upload cleanup, hourly (`17 * * * *`):

```sh
curl --fail --silent --show-error --request POST \
  --header "x-cron-secret: $CRON_SECRET" \
  "https://<domain>/api/v1/cron/uploads/cleanup"
```

Cleanup removes unclaimed staged uploads after 24 hours unless a Bahan record still references the file path. Schedule it separately from deadlines so storage failures do not block notifications.

Assignment cycles, each as its own task with the same header. Schedules below are in UTC (WITA = UTC+8); the use cases read dates in WITA regardless of the container time zone. Run `close-cycles` before `open-cycles` so a week that starts in a new month does not receive carry-over from the previous month.

| Task | Schedule (UTC) | WITA | Endpoint |
|---|---|---|---|
| Close ended cycles | `5 16 * * *` | daily 00:05 | `/api/v1/cron/penugasan/close-cycles` (weekly and monthly) |
| Open the weekly cycle | `15 16 * * 6` | Sunday 00:15 | `/api/v1/cron/penugasan/open-cycles?jenis=MINGGUAN` |
| Scheduled releases | `*/30 * * * *` | every 30 minutes | `/api/v1/cron/penugasan/release-scheduled` |

```sh
curl --fail --silent --show-error --request POST \
  --header "x-cron-secret: $CRON_SECRET" \
  "https://<domain>/api/v1/cron/penugasan/close-cycles"
```

Weekly cycles are created already released, so ketua tim only delegate. If the scheduler is down, the delegation forms create and release the chosen week through `POST /api/v1/siklus-penugasan/ensure-weekly`, which also closes that tim's ended cycles first. Monthly cycles are unchanged: they open as DRAFT through `open-cycles?jenis=BULANAN` or manually, and ketua tim release them. `auto-assess` stays a manual recovery task. Keep failure and retry separate from deadline tasks.

## Backup, smoke test, and rollback

1. Schedule encrypted PostgreSQL backups on separate storage.
2. Test restoration to a temporary database and check migrations and important row counts.
3. Smoke-test `/api/health`, web/mobile login, `/auth/me`, activity/team/RK reads, photo and PDF upload, authorized download, FCM and manual cron.
4. Record the immutable image tag and migrations for every release.
5. If the schema remains compatible, roll back to the previous image. Otherwise stop traffic and follow the tested restore/migration runbook; never run `migrate reset` in production.
