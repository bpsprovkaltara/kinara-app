# Referensi API v1

Dokumen ini digenerate dari route tree `src/app/api/v1/**/route.ts` dan
dijaga oleh `scripts/check-api-docs.mjs` — jalankan script itu setiap
menambah/mengubah route. Nama field body/query diverifikasi dari skema Zod
di `src/shared/validations/` (sumber kebenaran parameter; dokumen ini tidak
menduplikasi daftar field per endpoint).

## Autentikasi

Tiga kategori auth:

1. **Cookie NextAuth (web)** — sesi browser dashboard.
2. **Bearer token (mobile)** — header `Authorization: Bearer <jwt>` dari
   `POST /api/v1/auth/login` (satu-satunya endpoint publik). Bearer selalu
   menang atas cookie; bearer invalid ditolak 401 tanpa fallback ke cookie.
3. **Cron secret (internal)** — endpoint `/api/v1/cron/*` tidak memakai
   sesi; wajib header `x-cron-secret` yang cocok `CRON_SECRET`.

`proxy.ts` meng-gate `/api/v1/*` (butuh sesi) KECUALI `POST /auth/login`
dan `/api/v1/cron/*`. Setiap route tetap melakukan auth + policy
otoritatif per request — proxy hanya gate kasar.

## Envelope respons

Sukses: `{ "success": true, "data": ..., }` — `ok(data, meta)` menyebar
`meta` ke root (mis. `total`, `page`); `created()` → 201; `noContent()` → 204.

Error: `{ "error", "code", "details"? }` dengan pemetaan status:
`VALIDATION_ERROR` 400 · `AUTHENTICATION_ERROR` 401 · `AUTHORIZATION_ERROR`
403 · `NOT_FOUND` 404 · `CONFLICT` 409 · `APPLICATION_ERROR`/non-AppError 500.

Pengecualian kontrak legacy (dijaga untuk kompatibilitas klien mobile,
tercatat di plan 009): `auth/login`, `auth/me`, `rencana-kinerja`, dan
beberapa error 4xx `upload`/`uploads` memakai body plain tanpa `code`.

## Paginasi

Query list memakai `page`/`limit` (`skip`/`take` di repository, dari
`src/shared/utils/pagination.ts`) dan selalu memfilter `deletedAt: null`.

## aktivitas Skema validasi: `aktivitas`, `aktivitas-lampiran` (src/shared/validations/). Otorisasi: access-aktivitas-policy, team-membership, role-policy.
### DELETE /api/v1/aktivitas/:id

### GET /api/v1/aktivitas

### GET /api/v1/aktivitas/:id

### GET /api/v1/aktivitas/:id/lampiran

### PATCH /api/v1/aktivitas/:id

### PATCH /api/v1/aktivitas/:id/status

### POST /api/v1/aktivitas

### POST /api/v1/aktivitas/:id/approve-proposal

### POST /api/v1/aktivitas/:id/lampiran

### POST /api/v1/aktivitas/:id/lampiran/:lampiranId/approve

### POST /api/v1/aktivitas/:id/lampiran/:lampiranId/reject

### POST /api/v1/aktivitas/:id/mark-reviewed

### POST /api/v1/aktivitas/:id/reject-proposal

### POST /api/v1/aktivitas/:id/submit-review

### POST /api/v1/aktivitas/:id/verify

### POST /api/v1/aktivitas/bulk

### POST /api/v1/aktivitas/propose


## anggota-tim Otorisasi: team-membership.
### GET /api/v1/anggota-tim/check-ketua


## auth
### GET /api/v1/auth/me

### POST /api/v1/auth/login


## bahan Skema validasi: `bahan` (src/shared/validations/). Otorisasi: access-bahan-policy.
### DELETE /api/v1/bahan/:id

### GET /api/v1/bahan

### GET /api/v1/bahan/:id

### GET /api/v1/bahan/tags

### PATCH /api/v1/bahan/:id

### POST /api/v1/bahan

### POST /api/v1/bahan/fetch-metadata


## cron
### POST /api/v1/cron/integrations/menara

### POST /api/v1/cron/notifikasi/deadline

### POST /api/v1/cron/penugasan/auto-assess

### POST /api/v1/cron/penugasan/close-cycles

### POST /api/v1/cron/penugasan/open-cycles

### POST /api/v1/cron/penugasan/release-scheduled

### POST /api/v1/cron/uploads/cleanup


## dashboard
### GET /api/v1/dashboard/metrics


## device-tokens Skema validasi: `device-token` (src/shared/validations/).
### DELETE /api/v1/device-tokens

### POST /api/v1/device-tokens


## iku Skema validasi: `iku` (src/shared/validations/). Otorisasi: unit-scope-policy, role-policy.
### DELETE /api/v1/iku/:id

### GET /api/v1/iku

### GET /api/v1/iku/:id

### PATCH /api/v1/iku/:id

### POST /api/v1/iku

### POST /api/v1/iku/:id/revisi

### POST /api/v1/iku/:id/revisi/approve

### POST /api/v1/iku/:id/revisi/reject

### POST /api/v1/iku/:id/terima

### POST /api/v1/iku/:id/turunkan


## integrations Skema validasi: `kipapp`, `menara-sync` (src/shared/validations/). Otorisasi: role-policy.
### GET /api/v1/integrations/kipapp/batches

### GET /api/v1/integrations/menara/sync

### POST /api/v1/integrations/kipapp/import

### POST /api/v1/integrations/kipapp/raw-payloads/:id/reprocess

### POST /api/v1/integrations/menara/sync

### PUT /api/v1/integrations/menara/unit-mappings


## jabatan Skema validasi: `jabatan` (src/shared/validations/). Otorisasi: role-policy.
### DELETE /api/v1/jabatan/:id

### GET /api/v1/jabatan

### GET /api/v1/jabatan/:id

### PATCH /api/v1/jabatan/:id

### POST /api/v1/jabatan


## kategori-pekerjaan
### GET /api/v1/kategori-pekerjaan


## kegiatan Skema validasi: `bahan`, `kegiatan` (src/shared/validations/). Otorisasi: access-kegiatan-policy.
### DELETE /api/v1/kegiatan/:id

### DELETE /api/v1/kegiatan/:id/bahan/:bahanId

### DELETE /api/v1/kegiatan/:id/rk-anggota/:rkAnggotaId

### GET /api/v1/kegiatan

### GET /api/v1/kegiatan/:id

### GET /api/v1/kegiatan/:id/bahan

### GET /api/v1/kegiatan/:id/rk-anggota

### PATCH /api/v1/kegiatan/:id

### POST /api/v1/kegiatan

### POST /api/v1/kegiatan/:id/bahan

### POST /api/v1/kegiatan/:id/rk-anggota


## laporan-bulanan Skema validasi: `laporan-bulanan` (src/shared/validations/). Otorisasi: access-laporan-bulanan-policy, role-policy, team-membership.
### DELETE /api/v1/laporan-bulanan/:id

### GET /api/v1/laporan-bulanan

### GET /api/v1/laporan-bulanan/:id

### POST /api/v1/laporan-bulanan


## notifications
### GET /api/v1/notifications

### PATCH /api/v1/notifications

### PATCH /api/v1/notifications/:id/read


## pegawai Skema validasi: `pegawai` (src/shared/validations/). Otorisasi: role-policy.
### DELETE /api/v1/pegawai/:id

### GET /api/v1/pegawai

### GET /api/v1/pegawai/:id

### PATCH /api/v1/pegawai/:id

### PATCH /api/v1/pegawai/:id/reset-password

### PATCH /api/v1/pegawai/:id/toggle-active

### POST /api/v1/pegawai


## penugasan-target
### GET /api/v1/penugasan-target

### POST /api/v1/penugasan-target

### POST /api/v1/penugasan-target/:id/revisi

### POST /api/v1/penugasan-target/:id/revisi/approve

### POST /api/v1/penugasan-target/:id/revisi/reject

### POST /api/v1/penugasan-target/:id/terima


## periode
### GET /api/v1/periode


## proyek Skema validasi: `bahan`, `proyek` (src/shared/validations/). Otorisasi: access-proyek-policy, access-kegiatan-policy.
### DELETE /api/v1/proyek/:id

### DELETE /api/v1/proyek/:id/bahan/:bahanId

### GET /api/v1/proyek

### GET /api/v1/proyek/:id

### GET /api/v1/proyek/:id/bahan

### PATCH /api/v1/proyek/:id

### POST /api/v1/proyek

### POST /api/v1/proyek/:id/bahan


## rencana-kinerja
### GET /api/v1/rencana-kinerja


## rk-anggota Skema validasi: `rk-anggota` (src/shared/validations/). Otorisasi: access-rk-anggota-policy, role-policy.
### DELETE /api/v1/rk-anggota/:id

### DELETE /api/v1/rk-anggota/:id/anggota/:pegawaiId

### GET /api/v1/rk-anggota

### GET /api/v1/rk-anggota/:id

### GET /api/v1/rk-anggota/:id/anggota

### PATCH /api/v1/rk-anggota/:id

### POST /api/v1/rk-anggota

### POST /api/v1/rk-anggota/:id/anggota


## rk-ketua Skema validasi: `rk-ketua` (src/shared/validations/). Otorisasi: role-policy, team-membership.
### DELETE /api/v1/rk-ketua/:id

### GET /api/v1/rk-ketua

### GET /api/v1/rk-ketua/:id

### PATCH /api/v1/rk-ketua/:id

### POST /api/v1/rk-ketua


## search
### GET /api/v1/search


## siklus-penugasan Skema validasi: `siklus-penugasan` (src/shared/validations/). Otorisasi: access-siklus-policy, role-policy, team-membership.
### GET /api/v1/siklus-penugasan

### POST /api/v1/siklus-penugasan

### POST /api/v1/siklus-penugasan/:id/close

### POST /api/v1/siklus-penugasan/:id/release

### POST /api/v1/siklus-penugasan/:id/schedule-release


## tim Skema validasi: `tim`, `bahan` (src/shared/validations/). Otorisasi: role-policy, access-tim-bahan-policy.
### DELETE /api/v1/tim/:id

### DELETE /api/v1/tim/:id/anggota/:anggotaId

### DELETE /api/v1/tim/:id/bahan/:bahanId

### GET /api/v1/tim

### GET /api/v1/tim/:id

### GET /api/v1/tim/:id/anggota

### GET /api/v1/tim/:id/bahan

### PATCH /api/v1/tim/:id

### PATCH /api/v1/tim/:id/anggota/:anggotaId

### POST /api/v1/tim

### POST /api/v1/tim/:id/anggota

### POST /api/v1/tim/:id/bahan


## unit-kerja Skema validasi: `unit-kerja` (src/shared/validations/).
### GET /api/v1/unit-kerja

### POST /api/v1/unit-kerja


## upload
### POST /api/v1/upload


## uploads
### GET /api/v1/uploads/:...path


## wilayah Skema validasi: `wilayah` (src/shared/validations/). Otorisasi: role-policy.
### DELETE /api/v1/wilayah/:id

### GET /api/v1/wilayah

### GET /api/v1/wilayah/:id

### PATCH /api/v1/wilayah/:id

### POST /api/v1/wilayah


## Catatan khusus per grup

### auth
- `POST /auth/login` — publik (rate-limit per-IP dan per-email; pesan
  kegagalan generik). Mengembalikan bearer JWT untuk klien mobile.
- `GET /auth/me` — selalu membaca profil Pegawai terbaru dari sesi/bearer.

### cron
Internal. Wajib `x-cron-secret`; tanpa/mismatch → 401 (fail-closed).
`uploads/cleanup` membersihkan staged upload orphan; `penugasan/*`
mengelola siklus (open/close/release/auto-assess); `notifikasi/deadline`
memakai ledger idempoten; `integrations/menara` memicu sync ber-lease.

### upload & uploads
- `POST /upload` — staging file: allowlist tipe + maksimum 10 MiB
  (`src/shared/constants/upload.constants.ts`), verifikasi signature file
  (bukan MIME client), nama opaque, terikat `pegawaiId`, kuota
  `UPLOAD_QUOTA_BYTES` dicek atomik (advisory lock per-pegawai). Claim
  single-use.
- `GET /uploads/:...path` — download; lolos ownership atau policy
  Aktivitas. Respons selalu `X-Content-Type-Options: nosniff`,
  `Cache-Control: private, no-store`. Path traversal ditolak.

### bahan
- `POST /bahan/fetch-metadata` — link preview dengan guard anti-SSRF
  (IP literal privat/loopback/link-local diblokir, NXDOMAIN fail-closed,
  setiap redirect hop divalidasi, maksimum 3 hop).

### integrations
- **kipapp** — hanya PPK/ADMIN_HR. Import batch dengan hash payload untuk
  dedup; hasil bisa `OK`/`PARTIAL`/`ERROR` (PARTIAL by design).
- **menara** — read-only terhadap upstream. Sync manual/cron memakai
  lease + fencing. `PUT unit-mappings` mengelola crosswalk unit.

### dashboard, search, rencana-kinerja
Read-model agregat dengan cache Redis `cacheAside()` (fallback `BYPASS`
bila Redis tidak tersedia). `rencana-kinerja` dan `search` memakai cache
versioned yang di-invalidate setelah write planning.

### device-tokens
Registrasi/penghapusan token FCM milik pegawai sendiri.

---

Dirawat oleh `node scripts/check-api-docs.mjs` — exit 0 berarti semua
endpoint route tree terdokumentasi dan tidak ada seksi hantu.
