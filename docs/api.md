# Kinara API

## Summary

Routes are defined under `src/app/api/`; most application routes use `/api/v1/`. The deployed origin is environment-specific. Standard helpers return `{"success": true, "data": ...}` for success, with list metadata at the root; `created` uses 201 and `noContent` uses 204. Error mapping returns `error`, `code` and optional `details`. Some routes use custom responses; the route and its tests are authoritative.

## Authentication

Browser routes use NextAuth sessions; native clients may provide a Bearer token. `auth()` treats bearer as authoritative and does not fall back to cookies when a supplied bearer is invalid. Proxy is a coarse gate, not a substitute for route-level actor and object authorization. `POST /api/v1/auth/login` is public; cron handlers validate `x-cron-secret` independently and fail closed. `POST /api/webhook/new-reminder` has no session either: it verifies `X-Signature` (HMAC-SHA256 of the raw body) and rejects everything when the secret is not set. See `src/infrastructure/auth/` and `src/application/policies/`.

## Health and observability

`GET /api/health` is a public database readiness check. It returns `200 {"status":"ready"}` when the database query succeeds, and `503 {"status":"unavailable"}` when it fails, with `Cache-Control: no-store`.

```bash
curl --fail http://localhost:3000/api/health
```

## Mobile authentication

`POST /api/v1/auth/login` accepts a JSON body with `email` and `password`. Successful authentication returns `success: true` and `data` containing `token`, `tokenType: "Bearer"`, `expiresAt`, and `user`. Invalid credentials or malformed/oversized input return a generic 401; rate limiting can return 429 with `Retry-After`. Responses are `no-store`.

```json
{"email":"user@example.test","password":"example-password"}
```

## AUDITOR

AUDITOR can read records within the same visibility rules as before. Domain mutations return HTTP 403 with `AUTHORIZATION_ERROR`, including updates to notification read status and upload requests. Login and logout remain available.

## Aktivitas status counts

`GET /api/v1/aktivitas?includeStatusCounts=true` adds `statusCounts`, an object of status to number of activities, next to `total` and `pagination`. It covers every page of the actor's visible list under the other filters and ignores `status`, so the numbers stay the same while one status is selected. Statuses without activities are left out.

## Bahan tags

`GET /api/v1/bahan/tags` requires the authenticated employee’s own `unitKerjaId`. It returns up to 50 distinct lowercase tags from active unit Bahan and the viewer’s personal Bahan. Use the optional `search` parameter to filter by a case-insensitive substring. Requests for another unit return HTTP 403.

## Global search

`GET /api/v1/search` requires a session and searches with `q` (at least 2 characters after trimming; shorter queries return empty groups) and optional `limit` (1–10, default 5). The response data has the groups `proyek`, `kegiatan`, `rkAnggota`, `rkKetua`, `tim`, `pegawai`, `aktivitas` and `bahan`, each limited by the actor's list scope (`kegiatan` uses the `/kegiatan` list scope). `aktivitas` items also carry `pegawaiId`, `pegawaiNama` and `rkAnggotaNama` so the client can open the actor's own activity in Aktivitas Saya and someone else's through its RK Anggota. `bahan` matches `judul`, `deskripsi` or an exact lowercase tag, returns `id`, `judul`, `url`, `filePath` and `tags`, and contains only active Bahan from the actor's own `unitKerjaId` that are `UNIT` or the actor's own `PERSONAL`. Bahan writes invalidate the search cache.

## IKU

`GET /api/v1/iku` requires a session and the `canAccessIKU` policy (KEPALA or UMUM) or an active team lead (`AnggotaTim.isKetua` on an active team). It accepts optional UUID `periodeId` and `timId`, trimmed `search` (1–100 characters), `page` (integer ≥1, default 1) and `limit` (integer 1–100, default 20). Results are scoped to readable organizational units and returned with root `total` and `pagination` metadata. `POST /api/v1/iku` requires KEPALA or SUPER_ADMIN; IKU belongs to the actor’s own unit when `unitKerjaId` is omitted. An explicitly supplied unit must be within the actor’s writable units. Create validation requires UUID `periodeId`, nonempty `name` up to 500 characters and numeric `target` 0–100. Optional `code`, when present, matches `IKU-` plus at least two digits; optional `timId` and `unitKerjaId` are UUIDs.

An unauthenticated request to either method returns status 401 with:

```json
{"error":"Unauthorized"}
```

Example request body for an existing performance period:

```json
{"periodeId":"00000000-0000-4000-8000-000000000001","code":"IKU-01","name":"Example indicator","target":80}
```

The create response is status 201 with the created entity in the `data` envelope. See `src/app/api/v1/iku/route.ts`, `src/shared/validations/iku.validation.ts`, and `tests/api/iku-cascade.test.ts`.

## Hapus bukti dukung

`DELETE /api/v1/aktivitas/[id]/lampiran/[lampiranId]` soft-deletes the lampiran and permanently deletes its file, returning `{ fileLeftBehind }`; `true` means the file could not be deleted from Drive or disk. A pending lampiran can be deleted by its uploader, a rejected one by the uploader or a member of the RK (403 otherwise); approved lampiran and aktivitas in `REVIEW`, `REVIEWED` or `DONE` return 409. `GET .../lampiran` marks each item with `canDelete` for the current user. `POST .../submit-review` returns 400 while a rejected lampiran remains. See [ADR 0012](decisions/0012-hapus-bukti-dukung.md).

## Google Drive bukti dukung

Off unless the Google variables in `.env.example` are set. `GET /api/v1/google-drive` returns `{ enabled, connection }`; `GET /api/v1/google-drive/connect?returnTo=/task` redirects to Google with `drive.file`, PKCE and an encrypted state cookie; the callback redirects back with `?drive=terhubung|dibatalkan|izin-kurang|akun-dipakai|gagal` (`akun-dipakai`: another pegawai's connection holds that Google account; nothing changes); `DELETE` revokes the token and returns 204. `POST /api/v1/aktivitas/[id]/lampiran` accepts `storage: "GDRIVE"` with a staged `filePath`: the file moves to the pegawai's Drive, the lampiran stores the Drive link in `url` with `storage: "GDRIVE"`, and the staged copy is removed. When Drive is not connected or fails the route returns 409 with `details.reason = "GOOGLE_DRIVE_UPLOAD_FAILED"`; nothing is stored and the staged upload stays claimable for a retry. While the integration is on, a `filePath` without `storage: "GDRIVE"` returns 409 with `details.reason = "GOOGLE_DRIVE_REQUIRED"`; pasted `url` links need no Drive. AUDITOR receives 403 on connect, callback and disconnect. See `src/app/api/v1/google-drive/` and `tests/integration/api/google-drive-routes-http.test.ts`.

## Kotak Masuk (IMAP, read-only)

Off unless `MAIL_IMAP_HOST` and `MAIL_CRED_ENC_KEY` in `.env.example` are set. `GET /api/v1/kotak-masuk` returns `{ enabled, allowedDomain, webmailUrl, connection }`; `POST` with `{ username, password }` logs in to the configured IMAP host (TLS) and, only when the server accepts it, stores the password encrypted (AES-256-GCM, never returned); a rejected login is 400 and an unreachable server 500. `DELETE` removes the stored password and returns 204. `GET /api/v1/kotak-masuk/pesan?page&limit&unread=1&q=` lists INBOX newest first with `total`, `unreadCount` and `pagination`; `GET /api/v1/kotak-masuk/pesan/[uid]` returns one message (raw sender HTML with small `cid:` images inlined; the client sanitizes it with DOMPurify and renders it in a sandboxed iframe) and marks it read on the mail server; `GET /api/v1/kotak-masuk/pesan/[uid]/lampiran/[index]` always downloads as `application/octet-stream` with `nosniff`. Every response is `private, no-store`; message content is never stored in Kinara. When the server later rejects the stored password the routes return 409 and the connection shows `status: "ERROR"` until the pegawai reconnects. AUDITOR receives 403 on connect and disconnect. See `src/app/api/v1/kotak-masuk/` and `tests/integration/api/kotak-masuk-routes-http.test.ts`.

## Route inventory

The following paths and exported methods are derived from the route files in this revision. Access rules, request validation and response shapes differ by method; inspect the linked source and tests before integration. This inventory does not assert that every route follows the standard helper envelope.

| Path | Exported methods |
|---|---|
| `/api/health` | `GET` |
| `/api/webhook/new-reminder` | `POST` |
| `/api/v1/aktivitas/[id]/approve-proposal` | `POST` |
| `/api/v1/aktivitas/[id]/isian-kirim` | `PATCH` |
| `/api/v1/aktivitas/[id]/lampiran/[lampiranId]/approve` | `POST` |
| `/api/v1/aktivitas/[id]/lampiran/[lampiranId]/reject` | `POST` |
| `/api/v1/aktivitas/[id]/lampiran/[lampiranId]` | `DELETE` |
| `/api/v1/aktivitas/[id]/lampiran` | `GET`, `POST` |
| `/api/v1/aktivitas/[id]/mark-reviewed` | `POST` |
| `/api/v1/aktivitas/[id]/reject-proposal` | `POST` |
| `/api/v1/aktivitas/[id]/rk-skp` | `GET`, `PATCH` |
| `/api/v1/aktivitas/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/aktivitas/[id]/status` | `PATCH` |
| `/api/v1/aktivitas/[id]/submit-review` | `POST` |
| `/api/v1/aktivitas/[id]/verify` | `POST` |
| `/api/v1/aktivitas/bulk` | `POST` |
| `/api/v1/aktivitas/propose` | `POST` |
| `/api/v1/aktivitas` | `GET`, `POST` |
| `/api/v1/anggota-tim/check-ketua` | `GET` |
| `/api/v1/auth/login` | `POST` |
| `/api/v1/auth/me` | `GET` |
| `/api/v1/bahan/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/bahan/fetch-metadata` | `POST` |
| `/api/v1/bahan` | `GET`, `POST` |
| `/api/v1/bahan/tags` | `GET` |
| `/api/v1/cron/integrations/menara` | `POST` |
| `/api/v1/cron/notifikasi/deadline` | `POST` |
| `/api/v1/cron/notifikasi/whatsapp` | `POST` |
| `/api/v1/cron/penugasan/auto-assess` | `POST` |
| `/api/v1/cron/penugasan/close-cycles` | `POST` |
| `/api/v1/cron/penugasan/open-cycles` | `POST` |
| `/api/v1/cron/penugasan/release-scheduled` | `POST` |
| `/api/v1/cron/uploads/cleanup` | `POST` |
| `/api/v1/dashboard/metrics` | `GET` |
| `/api/v1/google-drive` | `GET`, `DELETE` |
| `/api/v1/google-drive/callback` | `GET` |
| `/api/v1/google-drive/connect` | `GET` |
| `/api/v1/device-tokens` | `POST`, `DELETE` |
| `/api/v1/kotak-masuk` | `GET`, `POST`, `DELETE` |
| `/api/v1/kotak-masuk/pesan` | `GET` |
| `/api/v1/kotak-masuk/pesan/[uid]` | `GET` |
| `/api/v1/kotak-masuk/pesan/[uid]/lampiran/[index]` | `GET` |
| `/api/v1/iku/[id]/revisi/approve` | `POST` |
| `/api/v1/iku/[id]/revisi/reject` | `POST` |
| `/api/v1/iku/[id]/revisi` | `POST` |
| `/api/v1/iku/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/iku/[id]/terima` | `POST` |
| `/api/v1/iku/[id]/turunkan` | `POST` |
| `/api/v1/iku` | `GET`, `POST` |
| `/api/v1/integrations/kipapp/batches` | `GET` |
| `/api/v1/integrations/kipapp/import` | `POST` |
| `/api/v1/integrations/kipapp/kirim/prepare` | `POST` |
| `/api/v1/integrations/kipapp/kirim/receipt` | `POST` |
| `/api/v1/integrations/kipapp/kirim/receipt/[id]` | `DELETE` |
| `/api/v1/integrations/kipapp/raw-payloads/[id]/reprocess` | `POST` |
| `/api/v1/integrations/kipapp/skp` | `GET`, `POST` |
| `/api/v1/integrations/kipapp/skp/pasangan` | `PATCH` |
| `/api/v1/integrations/menara/sync` | `GET`, `POST` |
| `/api/v1/integrations/menara/unit-mappings` | `PUT` |
| `/api/v1/integrations/whatsapp/failures` | `GET` |
| `/api/v1/jabatan/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/jabatan` | `GET`, `POST` |
| `/api/v1/kategori-pekerjaan` | `GET` |
| `/api/v1/kegiatan/[id]/bahan/[bahanId]` | `DELETE` |
| `/api/v1/kegiatan/[id]/bahan` | `GET`, `POST` |
| `/api/v1/kegiatan/[id]/rk-anggota/[rkAnggotaId]` | `DELETE` |
| `/api/v1/kegiatan/[id]/rk-anggota` | `GET`, `POST` |
| `/api/v1/kegiatan/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/kegiatan` | `GET`, `POST` |
| `/api/v1/laporan-bulanan/[id]` | `GET`, `DELETE` |
| `/api/v1/laporan-bulanan` | `GET`, `POST` |
| `/api/v1/notifications/[id]/read` | `PATCH` |
| `/api/v1/notifications` | `GET`, `PATCH` |
| `/api/v1/pegawai/[id]/reset-password` | `PATCH` |
| `/api/v1/pegawai/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/pegawai/[id]/skp` | `GET` |
| `/api/v1/pegawai/[id]/toggle-active` | `PATCH` |
| `/api/v1/pegawai` | `GET`, `POST` |
| `/api/v1/penugasan-target/[id]/revisi/approve` | `POST` |
| `/api/v1/penugasan-target/[id]/revisi/reject` | `POST` |
| `/api/v1/penugasan-target/[id]/revisi` | `POST` |
| `/api/v1/penugasan-target/[id]/terima` | `POST` |
| `/api/v1/penugasan-target` | `GET`, `POST` |
| `/api/v1/periode` | `GET` |
| `/api/v1/proyek/[id]/bahan/[bahanId]` | `DELETE` |
| `/api/v1/proyek/[id]/bahan` | `GET`, `POST` |
| `/api/v1/proyek/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/proyek` | `GET`, `POST` |
| `/api/v1/rencana-kinerja` | `GET` |
| `/api/v1/rk-anggota/[id]/anggota/[pegawaiId]` | `DELETE` |
| `/api/v1/rk-anggota/[id]/anggota` | `GET`, `POST` |
| `/api/v1/rk-anggota/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/rk-anggota` | `GET`, `POST` |
| `/api/v1/rk-ketua/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/rk-ketua` | `GET`, `POST` |
| `/api/v1/search` | `GET` |
| `/api/v1/siklus-penugasan/[id]/close` | `POST` |
| `/api/v1/siklus-penugasan/[id]/release` | `POST` |
| `/api/v1/siklus-penugasan/[id]/schedule-release` | `POST` |
| `/api/v1/siklus-penugasan/ensure-weekly` | `POST` |
| `/api/v1/siklus-penugasan` | `GET`, `POST` |
| `/api/v1/tim/[id]/anggota/[anggotaId]` | `PATCH`, `DELETE` |
| `/api/v1/tim/[id]/anggota` | `GET`, `POST` |
| `/api/v1/tim/[id]/bahan/[bahanId]` | `DELETE` |
| `/api/v1/tim/[id]/bahan` | `GET`, `POST` |
| `/api/v1/tim/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/tim` | `GET`, `POST` |
| `/api/v1/unit-kerja` | `GET`, `POST` |
| `/api/v1/upload` | `POST` |
| `/api/v1/uploads/[...path]` | `GET` |
| `/api/v1/wilayah/[id]` | `GET`, `PATCH`, `DELETE` |
| `/api/v1/wilayah` | `GET`, `POST` |

NextAuth also owns `/api/auth/[...nextauth]`; its handlers are exported from the auth configuration.

## References

- [Database](database.md)
- [Architecture](architecture.md)
- `src/app/api/`, `src/interface-adapters/http/`, and API tests under `tests/api/`
