# API — Kinara

## Ringkasan

Base path `/api/v1`, lokal http://localhost:3000. Response sukses `{success:true,data}`; meta list di root, created 201, noContent 204. Error `{error,code,details?}`: validation 400, authentication 401, authorization 403, not-found 404, conflict 409, internal 500. Pengecualian legacy auth/login, auth/me, rencana-kinerja dan beberapa error upload tetap mengikuti source/test demi mobile.

List page/limit memakai util pagination dan filter deletedAt:null. Tabel endpoint mengikuti route tree working copy.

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



Login mobile membaca `{email,password}`, body maksimum2048 byte; token HS256 30 hari. 401 generik `{"success":false,"error":"Email atau password salah"}`, 429 dengan Retry-After900. Success data token/tokenType/expiresAt/user, header no-store. TRUST_PROXY hanya literal true mengizinkan forwarded IP; invalid bearer tidak fallback cookie.

## Health dan observability

GET `/api/health` publik di luar v1: 200 `{"status":"ready"}` bila PostgreSQL siap; 503 `{"status":"unavailable"}` bila gagal; no-store dan tanpa detail koneksi. Container menggunakannya. Telemetry read agregat memakai withApiTelemetry (Server-Timing/cache status); Redis tidak tersedia → BYPASS, API tetap berjalan. Tidak ada metrics/livez/readyz route terpisah pada tree saat ini.

## aktivitas

Skema validasi: `aktivitas`, `aktivitas-lampiran` (src/shared/validations/). Otorisasi: access-aktivitas-policy, team-membership, role-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### POST /api/v1/aktivitas/:id/approve-proposal

Validasi/guard: `ApproveAktivitasProposalSchema` · `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/approve-proposal/route.ts>).

### POST /api/v1/aktivitas/:id/lampiran/:lampiranId/approve

Validasi/guard: `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/lampiran/[lampiranId]/approve/route.ts>).

### POST /api/v1/aktivitas/:id/lampiran/:lampiranId/reject

Validasi/guard: `rejectLampiranSchema` · `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/lampiran/[lampiranId]/reject/route.ts>).

### GET /api/v1/aktivitas/:id/lampiran

Validasi/guard: `createLampiranSchema` · `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/lampiran/route.ts>).

### POST /api/v1/aktivitas/:id/lampiran

Validasi/guard: `createLampiranSchema` · `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/lampiran/route.ts>).

### POST /api/v1/aktivitas/:id/mark-reviewed

Validasi/guard: `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/mark-reviewed/route.ts>).

### POST /api/v1/aktivitas/:id/reject-proposal

Validasi/guard: `rejectProposalSchema` · `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/reject-proposal/route.ts>).

### GET /api/v1/aktivitas/:id

Validasi/guard: `updateAktivitasSchema` · `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/route.ts>).

### PATCH /api/v1/aktivitas/:id

Validasi/guard: `updateAktivitasSchema` · `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/route.ts>).

### DELETE /api/v1/aktivitas/:id

Validasi/guard: `updateAktivitasSchema` · `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/route.ts>).

### PATCH /api/v1/aktivitas/:id/status

Validasi/guard: `AktivitasIdSchema` · `updateAktivitasQuickStatusSchema` · `auth`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/status/route.ts>).

### POST /api/v1/aktivitas/:id/submit-review

Validasi/guard: `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/submit-review/route.ts>).

### POST /api/v1/aktivitas/:id/verify

Validasi/guard: `verifyAktivitasSchema` · `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/aktivitas/[id]/verify/route.ts>).

### POST /api/v1/aktivitas/bulk

Validasi/guard: `bulkDelegasiSchema` · `auth`. [Handler aktif](<../src/app/api/v1/aktivitas/bulk/route.ts>).

### POST /api/v1/aktivitas/propose

Validasi/guard: `proposeAktivitasSchema` · `auth`. [Handler aktif](<../src/app/api/v1/aktivitas/propose/route.ts>).

### GET /api/v1/aktivitas

Validasi/guard: `AktivitasListQuerySchema` · `createAktivitasSchema` · `auth`. [Handler aktif](<../src/app/api/v1/aktivitas/route.ts>).

### POST /api/v1/aktivitas

Validasi/guard: `AktivitasListQuerySchema` · `createAktivitasSchema` · `auth`. [Handler aktif](<../src/app/api/v1/aktivitas/route.ts>).

## anggota-tim

Otorisasi: team-membership.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/anggota-tim/check-ketua

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/anggota-tim/check-ketua/route.ts>).

## auth

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### POST /api/v1/auth/login

Validasi/guard: Boundary/use case; lihat source. [Handler aktif](<../src/app/api/v1/auth/login/route.ts>).

### GET /api/v1/auth/me

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/auth/me/route.ts>).

## bahan

Skema validasi: `bahan` (src/shared/validations/). Otorisasi: access-bahan-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/bahan/:id

Validasi/guard: `UpdateBahanSchema` · `evaluateBahanAccessPolicy` · `auth`. [Handler aktif](<../src/app/api/v1/bahan/[id]/route.ts>).

### PATCH /api/v1/bahan/:id

Validasi/guard: `UpdateBahanSchema` · `evaluateBahanAccessPolicy` · `auth`. [Handler aktif](<../src/app/api/v1/bahan/[id]/route.ts>).

### DELETE /api/v1/bahan/:id

Validasi/guard: `UpdateBahanSchema` · `evaluateBahanAccessPolicy` · `auth`. [Handler aktif](<../src/app/api/v1/bahan/[id]/route.ts>).

### POST /api/v1/bahan/fetch-metadata

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/bahan/fetch-metadata/route.ts>).

### GET /api/v1/bahan

Validasi/guard: `BahanListQuerySchema` · `CreateBahanSchema` · `auth`. [Handler aktif](<../src/app/api/v1/bahan/route.ts>).

### POST /api/v1/bahan

Validasi/guard: `BahanListQuerySchema` · `CreateBahanSchema` · `auth`. [Handler aktif](<../src/app/api/v1/bahan/route.ts>).

### GET /api/v1/bahan/tags

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/bahan/tags/route.ts>).

## cron

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### POST /api/v1/cron/integrations/menara

Validasi/guard: `isValidCronSecret`. [Handler aktif](<../src/app/api/v1/cron/integrations/menara/route.ts>).

### POST /api/v1/cron/notifikasi/deadline

Validasi/guard: `isValidCronSecret`. [Handler aktif](<../src/app/api/v1/cron/notifikasi/deadline/route.ts>).

### POST /api/v1/cron/penugasan/auto-assess

Validasi/guard: `isValidCronSecret`. [Handler aktif](<../src/app/api/v1/cron/penugasan/auto-assess/route.ts>).

### POST /api/v1/cron/penugasan/close-cycles

Validasi/guard: `isValidCronSecret`. [Handler aktif](<../src/app/api/v1/cron/penugasan/close-cycles/route.ts>).

### POST /api/v1/cron/penugasan/open-cycles

Validasi/guard: `isValidCronSecret`. [Handler aktif](<../src/app/api/v1/cron/penugasan/open-cycles/route.ts>).

### POST /api/v1/cron/penugasan/release-scheduled

Validasi/guard: `isValidCronSecret`. [Handler aktif](<../src/app/api/v1/cron/penugasan/release-scheduled/route.ts>).

### POST /api/v1/cron/uploads/cleanup

Validasi/guard: `isValidCronSecret`. [Handler aktif](<../src/app/api/v1/cron/uploads/cleanup/route.ts>).

Semua POST cron memverifikasi x-cron-secret lewat isValidCronSecret; unset/kosong/mismatch401. Deadline, upload cleanup, lifecycle penugasan dan Menara memiliki failure/retry terpisah. Menara menggunakan lease/fencing; network di luar transaksi.

## dashboard

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/dashboard/metrics

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/dashboard/metrics/route.ts>).

## device-tokens

Skema validasi: `device-token` (src/shared/validations/).

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### POST /api/v1/device-tokens

Validasi/guard: `RegisterDeviceTokenSchema` · `parsed` · `DeleteDeviceTokenSchema` · `auth`. [Handler aktif](<../src/app/api/v1/device-tokens/route.ts>).

### DELETE /api/v1/device-tokens

Validasi/guard: `RegisterDeviceTokenSchema` · `parsed` · `DeleteDeviceTokenSchema` · `auth`. [Handler aktif](<../src/app/api/v1/device-tokens/route.ts>).

## iku

Skema validasi: `iku` (src/shared/validations/). Otorisasi: unit-scope-policy, role-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### POST /api/v1/iku/:id/revisi/approve

Validasi/guard: `IKUIdSchema` · `auth`. [Handler aktif](<../src/app/api/v1/iku/[id]/revisi/approve/route.ts>).

### POST /api/v1/iku/:id/revisi/reject

Validasi/guard: `IKUIdSchema` · `auth`. [Handler aktif](<../src/app/api/v1/iku/[id]/revisi/reject/route.ts>).

### POST /api/v1/iku/:id/revisi

Validasi/guard: `IKUIdSchema` · `AjukanRevisiSchema` · `auth`. [Handler aktif](<../src/app/api/v1/iku/[id]/revisi/route.ts>).

### GET /api/v1/iku/:id

Validasi/guard: `IKUIdSchema` · `UpdateIKUSchema` · `auth`. [Handler aktif](<../src/app/api/v1/iku/[id]/route.ts>).

### PATCH /api/v1/iku/:id

Validasi/guard: `IKUIdSchema` · `UpdateIKUSchema` · `auth`. [Handler aktif](<../src/app/api/v1/iku/[id]/route.ts>).

### DELETE /api/v1/iku/:id

Validasi/guard: `IKUIdSchema` · `UpdateIKUSchema` · `auth`. [Handler aktif](<../src/app/api/v1/iku/[id]/route.ts>).

### POST /api/v1/iku/:id/terima

Validasi/guard: `IKUIdSchema` · `auth`. [Handler aktif](<../src/app/api/v1/iku/[id]/terima/route.ts>).

### POST /api/v1/iku/:id/turunkan

Validasi/guard: `IKUIdSchema` · `auth`. [Handler aktif](<../src/app/api/v1/iku/[id]/turunkan/route.ts>).

### GET /api/v1/iku

Validasi/guard: `IKUFilterSchema` · `CreateIKUSchema` · `auth`. [Handler aktif](<../src/app/api/v1/iku/route.ts>).

### POST /api/v1/iku

Validasi/guard: `IKUFilterSchema` · `CreateIKUSchema` · `auth`. [Handler aktif](<../src/app/api/v1/iku/route.ts>).

## integrations

Skema validasi: `kipapp`, `menara-sync` (src/shared/validations/). Otorisasi: role-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/integrations/kipapp/batches

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/integrations/kipapp/batches/route.ts>).

### POST /api/v1/integrations/kipapp/import

Validasi/guard: `kipappImportSchema` · `auth`. [Handler aktif](<../src/app/api/v1/integrations/kipapp/import/route.ts>).

### POST /api/v1/integrations/kipapp/raw-payloads/:id/reprocess

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/integrations/kipapp/raw-payloads/[id]/reprocess/route.ts>).

### GET /api/v1/integrations/menara/sync

Validasi/guard: `menaraSyncRequestSchema` · `auth`. [Handler aktif](<../src/app/api/v1/integrations/menara/sync/route.ts>).

### POST /api/v1/integrations/menara/sync

Validasi/guard: `menaraSyncRequestSchema` · `auth`. [Handler aktif](<../src/app/api/v1/integrations/menara/sync/route.ts>).

### PUT /api/v1/integrations/menara/unit-mappings

Validasi/guard: `menaraUnitMappingsSchema` · `auth`. [Handler aktif](<../src/app/api/v1/integrations/menara/unit-mappings/route.ts>).

Menara read-only snapshot/incremental dengan cursor, lease/fencing dan crosswalk unit. Snapshot live butuh konfirmasi eksplisit. KIPAPP hanya PPK/ADMIN_HR, hash sukses dedup, tim_matriks/proyek serta reprocess; counter/status OK/PARTIAL/ERROR dan posttransaction cache invalidation dipertahankan.

## jabatan

Skema validasi: `jabatan` (src/shared/validations/). Otorisasi: role-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/jabatan/:id

Validasi/guard: `UpdateJabatanSchema` · `auth`. [Handler aktif](<../src/app/api/v1/jabatan/[id]/route.ts>).

### PATCH /api/v1/jabatan/:id

Validasi/guard: `UpdateJabatanSchema` · `auth`. [Handler aktif](<../src/app/api/v1/jabatan/[id]/route.ts>).

### DELETE /api/v1/jabatan/:id

Validasi/guard: `UpdateJabatanSchema` · `auth`. [Handler aktif](<../src/app/api/v1/jabatan/[id]/route.ts>).

### GET /api/v1/jabatan

Validasi/guard: `JabatanListQuerySchema` · `CreateJabatanSchema` · `auth`. [Handler aktif](<../src/app/api/v1/jabatan/route.ts>).

### POST /api/v1/jabatan

Validasi/guard: `JabatanListQuerySchema` · `CreateJabatanSchema` · `auth`. [Handler aktif](<../src/app/api/v1/jabatan/route.ts>).

## kategori-pekerjaan

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/kategori-pekerjaan

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/kategori-pekerjaan/route.ts>).

## kegiatan

Skema validasi: `bahan`, `kegiatan` (src/shared/validations/). Otorisasi: access-kegiatan-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### DELETE /api/v1/kegiatan/:id/bahan/:bahanId

Validasi/guard: `auth` · `evaluateKegiatanAccessPolicy`. [Handler aktif](<../src/app/api/v1/kegiatan/[id]/bahan/[bahanId]/route.ts>).

### GET /api/v1/kegiatan/:id/bahan

Validasi/guard: `AttachBahanSchema` · `auth` · `evaluateKegiatanAccessPolicy`. [Handler aktif](<../src/app/api/v1/kegiatan/[id]/bahan/route.ts>).

### POST /api/v1/kegiatan/:id/bahan

Validasi/guard: `AttachBahanSchema` · `auth` · `evaluateKegiatanAccessPolicy`. [Handler aktif](<../src/app/api/v1/kegiatan/[id]/bahan/route.ts>).

### DELETE /api/v1/kegiatan/:id/rk-anggota/:rkAnggotaId

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/kegiatan/[id]/rk-anggota/[rkAnggotaId]/route.ts>).

### GET /api/v1/kegiatan/:id/rk-anggota

Validasi/guard: `auth` · `evaluateKegiatanAccessPolicy`. [Handler aktif](<../src/app/api/v1/kegiatan/[id]/rk-anggota/route.ts>).

### POST /api/v1/kegiatan/:id/rk-anggota

Validasi/guard: `auth` · `evaluateKegiatanAccessPolicy`. [Handler aktif](<../src/app/api/v1/kegiatan/[id]/rk-anggota/route.ts>).

### GET /api/v1/kegiatan/:id

Validasi/guard: `UpdateKegiatanSchema` · `auth` · `evaluateKegiatanEditAccessPolicy`. [Handler aktif](<../src/app/api/v1/kegiatan/[id]/route.ts>).

### PATCH /api/v1/kegiatan/:id

Validasi/guard: `UpdateKegiatanSchema` · `auth` · `evaluateKegiatanEditAccessPolicy`. [Handler aktif](<../src/app/api/v1/kegiatan/[id]/route.ts>).

### DELETE /api/v1/kegiatan/:id

Validasi/guard: `UpdateKegiatanSchema` · `auth` · `evaluateKegiatanEditAccessPolicy`. [Handler aktif](<../src/app/api/v1/kegiatan/[id]/route.ts>).

### GET /api/v1/kegiatan

Validasi/guard: `KegiatanListQuerySchema` · `CreateKegiatanSchema` · `auth` · `evaluateKegiatanAccessPolicy`. [Handler aktif](<../src/app/api/v1/kegiatan/route.ts>).

### POST /api/v1/kegiatan

Validasi/guard: `KegiatanListQuerySchema` · `CreateKegiatanSchema` · `auth` · `evaluateKegiatanAccessPolicy`. [Handler aktif](<../src/app/api/v1/kegiatan/route.ts>).

## laporan-bulanan

Skema validasi: `laporan-bulanan` (src/shared/validations/). Otorisasi: access-laporan-bulanan-policy, role-policy, team-membership.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/laporan-bulanan/:id

Validasi/guard: `auth` · `evaluateLaporanBulananAccessPolicy`. [Handler aktif](<../src/app/api/v1/laporan-bulanan/[id]/route.ts>).

### DELETE /api/v1/laporan-bulanan/:id

Validasi/guard: `auth` · `evaluateLaporanBulananAccessPolicy`. [Handler aktif](<../src/app/api/v1/laporan-bulanan/[id]/route.ts>).

### GET /api/v1/laporan-bulanan

Validasi/guard: `LaporanBulananListQuerySchema` · `GenerateLaporanBulananSchema` · `auth`. [Handler aktif](<../src/app/api/v1/laporan-bulanan/route.ts>).

### POST /api/v1/laporan-bulanan

Validasi/guard: `LaporanBulananListQuerySchema` · `GenerateLaporanBulananSchema` · `auth`. [Handler aktif](<../src/app/api/v1/laporan-bulanan/route.ts>).

## notifications

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### PATCH /api/v1/notifications/:id/read

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/notifications/[id]/read/route.ts>).

### GET /api/v1/notifications

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/notifications/route.ts>).

### PATCH /api/v1/notifications

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/notifications/route.ts>).

## pegawai

Skema validasi: `pegawai` (src/shared/validations/). Otorisasi: role-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### PATCH /api/v1/pegawai/:id/reset-password

Validasi/guard: `resetPasswordSchema` · `auth`. [Handler aktif](<../src/app/api/v1/pegawai/[id]/reset-password/route.ts>).

### GET /api/v1/pegawai/:id

Validasi/guard: `schema` · `auth`. [Handler aktif](<../src/app/api/v1/pegawai/[id]/route.ts>).

### PATCH /api/v1/pegawai/:id

Validasi/guard: `schema` · `auth`. [Handler aktif](<../src/app/api/v1/pegawai/[id]/route.ts>).

### DELETE /api/v1/pegawai/:id

Validasi/guard: `schema` · `auth`. [Handler aktif](<../src/app/api/v1/pegawai/[id]/route.ts>).

### PATCH /api/v1/pegawai/:id/toggle-active

Validasi/guard: `ToggleActiveSchema` · `auth`. [Handler aktif](<../src/app/api/v1/pegawai/[id]/toggle-active/route.ts>).

### GET /api/v1/pegawai

Validasi/guard: `pegawaiFilterSchema` · `createPegawaiSchema` · `auth`. [Handler aktif](<../src/app/api/v1/pegawai/route.ts>).

### POST /api/v1/pegawai

Validasi/guard: `pegawaiFilterSchema` · `createPegawaiSchema` · `auth`. [Handler aktif](<../src/app/api/v1/pegawai/route.ts>).

## penugasan-target

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### POST /api/v1/penugasan-target/:id/revisi/approve

Validasi/guard: `PenugasanTargetIdSchema` · `auth`. [Handler aktif](<../src/app/api/v1/penugasan-target/[id]/revisi/approve/route.ts>).

### POST /api/v1/penugasan-target/:id/revisi/reject

Validasi/guard: `PenugasanTargetIdSchema` · `auth`. [Handler aktif](<../src/app/api/v1/penugasan-target/[id]/revisi/reject/route.ts>).

### POST /api/v1/penugasan-target/:id/revisi

Validasi/guard: `PenugasanTargetIdSchema` · `AjukanRevisiPenugasanTargetSchema` · `auth`. [Handler aktif](<../src/app/api/v1/penugasan-target/[id]/revisi/route.ts>).

### POST /api/v1/penugasan-target/:id/terima

Validasi/guard: `PenugasanTargetIdSchema` · `auth`. [Handler aktif](<../src/app/api/v1/penugasan-target/[id]/terima/route.ts>).

### GET /api/v1/penugasan-target

Validasi/guard: `PenugasanTargetFilterSchema` · `CreatePenugasanTargetSchema` · `auth`. [Handler aktif](<../src/app/api/v1/penugasan-target/route.ts>).

### POST /api/v1/penugasan-target

Validasi/guard: `PenugasanTargetFilterSchema` · `CreatePenugasanTargetSchema` · `auth`. [Handler aktif](<../src/app/api/v1/penugasan-target/route.ts>).

## periode

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/periode

Validasi/guard: `PeriodeListQuerySchema` · `auth`. [Handler aktif](<../src/app/api/v1/periode/route.ts>).

## proyek

Skema validasi: `bahan`, `proyek` (src/shared/validations/). Otorisasi: access-proyek-policy, access-kegiatan-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### DELETE /api/v1/proyek/:id/bahan/:bahanId

Validasi/guard: `auth` · `evaluateProyekEditAccessPolicy`. [Handler aktif](<../src/app/api/v1/proyek/[id]/bahan/[bahanId]/route.ts>).

### GET /api/v1/proyek/:id/bahan

Validasi/guard: `AttachBahanSchema` · `auth` · `evaluateKegiatanAccessPolicy` · `evaluateProyekEditAccessPolicy`. [Handler aktif](<../src/app/api/v1/proyek/[id]/bahan/route.ts>).

### POST /api/v1/proyek/:id/bahan

Validasi/guard: `AttachBahanSchema` · `auth` · `evaluateKegiatanAccessPolicy` · `evaluateProyekEditAccessPolicy`. [Handler aktif](<../src/app/api/v1/proyek/[id]/bahan/route.ts>).

### GET /api/v1/proyek/:id

Validasi/guard: `UpdateProyekSchema` · `auth` · `evaluateProyekEditAccessPolicy`. [Handler aktif](<../src/app/api/v1/proyek/[id]/route.ts>).

### PATCH /api/v1/proyek/:id

Validasi/guard: `UpdateProyekSchema` · `auth` · `evaluateProyekEditAccessPolicy`. [Handler aktif](<../src/app/api/v1/proyek/[id]/route.ts>).

### DELETE /api/v1/proyek/:id

Validasi/guard: `UpdateProyekSchema` · `auth` · `evaluateProyekEditAccessPolicy`. [Handler aktif](<../src/app/api/v1/proyek/[id]/route.ts>).

### GET /api/v1/proyek

Validasi/guard: `ProyekListQuerySchema` · `CreateProyekSchema` · `auth` · `evaluateProyekAccessPolicy`. [Handler aktif](<../src/app/api/v1/proyek/route.ts>).

### POST /api/v1/proyek

Validasi/guard: `ProyekListQuerySchema` · `CreateProyekSchema` · `auth` · `evaluateProyekAccessPolicy`. [Handler aktif](<../src/app/api/v1/proyek/route.ts>).

## rencana-kinerja

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/rencana-kinerja

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/rencana-kinerja/route.ts>).

## rk-anggota

Skema validasi: `rk-anggota` (src/shared/validations/). Otorisasi: access-rk-anggota-policy, role-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### DELETE /api/v1/rk-anggota/:id/anggota/:pegawaiId

Validasi/guard: `auth` · `evaluateRKAnggotaAccessPolicy`. [Handler aktif](<../src/app/api/v1/rk-anggota/[id]/anggota/[pegawaiId]/route.ts>).

### GET /api/v1/rk-anggota/:id/anggota

Validasi/guard: `AddAnggotaRKAnggotaSchema` · `auth` · `evaluateRKAnggotaAccessPolicy`. [Handler aktif](<../src/app/api/v1/rk-anggota/[id]/anggota/route.ts>).

### POST /api/v1/rk-anggota/:id/anggota

Validasi/guard: `AddAnggotaRKAnggotaSchema` · `auth` · `evaluateRKAnggotaAccessPolicy`. [Handler aktif](<../src/app/api/v1/rk-anggota/[id]/anggota/route.ts>).

### GET /api/v1/rk-anggota/:id

Validasi/guard: `UpdateRKAnggotaSchema` · `auth` · `evaluateRKAnggotaAccessPolicy`. [Handler aktif](<../src/app/api/v1/rk-anggota/[id]/route.ts>).

### PATCH /api/v1/rk-anggota/:id

Validasi/guard: `UpdateRKAnggotaSchema` · `auth` · `evaluateRKAnggotaAccessPolicy`. [Handler aktif](<../src/app/api/v1/rk-anggota/[id]/route.ts>).

### DELETE /api/v1/rk-anggota/:id

Validasi/guard: `UpdateRKAnggotaSchema` · `auth` · `evaluateRKAnggotaAccessPolicy`. [Handler aktif](<../src/app/api/v1/rk-anggota/[id]/route.ts>).

### GET /api/v1/rk-anggota

Validasi/guard: `RKAnggotaListQuerySchema` · `CreateRKAnggotaSchema` · `auth`. [Handler aktif](<../src/app/api/v1/rk-anggota/route.ts>).

### POST /api/v1/rk-anggota

Validasi/guard: `RKAnggotaListQuerySchema` · `CreateRKAnggotaSchema` · `auth`. [Handler aktif](<../src/app/api/v1/rk-anggota/route.ts>).

## rk-ketua

Skema validasi: `rk-ketua` (src/shared/validations/). Otorisasi: role-policy, team-membership.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/rk-ketua/:id

Validasi/guard: `UpdateRKKetuaSchema` · `auth`. [Handler aktif](<../src/app/api/v1/rk-ketua/[id]/route.ts>).

### PATCH /api/v1/rk-ketua/:id

Validasi/guard: `UpdateRKKetuaSchema` · `auth`. [Handler aktif](<../src/app/api/v1/rk-ketua/[id]/route.ts>).

### DELETE /api/v1/rk-ketua/:id

Validasi/guard: `UpdateRKKetuaSchema` · `auth`. [Handler aktif](<../src/app/api/v1/rk-ketua/[id]/route.ts>).

### GET /api/v1/rk-ketua

Validasi/guard: `RKKetuaListQuerySchema` · `CreateRKKetuaSchema` · `auth`. [Handler aktif](<../src/app/api/v1/rk-ketua/route.ts>).

### POST /api/v1/rk-ketua

Validasi/guard: `RKKetuaListQuerySchema` · `CreateRKKetuaSchema` · `auth`. [Handler aktif](<../src/app/api/v1/rk-ketua/route.ts>).

## search

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/search

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/search/route.ts>).

## siklus-penugasan

Skema validasi: `siklus-penugasan` (src/shared/validations/). Otorisasi: access-siklus-policy, role-policy, team-membership.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### POST /api/v1/siklus-penugasan/:id/close

Validasi/guard: `closeSiklusSchema` · `auth`. [Handler aktif](<../src/app/api/v1/siklus-penugasan/[id]/close/route.ts>).

### POST /api/v1/siklus-penugasan/:id/release

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/siklus-penugasan/[id]/release/route.ts>).

### POST /api/v1/siklus-penugasan/:id/schedule-release

Validasi/guard: `scheduleReleaseSchema` · `auth`. [Handler aktif](<../src/app/api/v1/siklus-penugasan/[id]/schedule-release/route.ts>).

### GET /api/v1/siklus-penugasan

Validasi/guard: `listSiklusSchema` · `createSiklusSchema` · `auth`. [Handler aktif](<../src/app/api/v1/siklus-penugasan/route.ts>).

### POST /api/v1/siklus-penugasan

Validasi/guard: `listSiklusSchema` · `createSiklusSchema` · `auth`. [Handler aktif](<../src/app/api/v1/siklus-penugasan/route.ts>).

## tim

Skema validasi: `tim`, `bahan` (src/shared/validations/). Otorisasi: role-policy, access-tim-bahan-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### PATCH /api/v1/tim/:id/anggota/:anggotaId

Validasi/guard: `UpdateAnggotaTimSchema` · `auth`. [Handler aktif](<../src/app/api/v1/tim/[id]/anggota/[anggotaId]/route.ts>).

### DELETE /api/v1/tim/:id/anggota/:anggotaId

Validasi/guard: `UpdateAnggotaTimSchema` · `auth`. [Handler aktif](<../src/app/api/v1/tim/[id]/anggota/[anggotaId]/route.ts>).

### GET /api/v1/tim/:id/anggota

Validasi/guard: `AddAnggotaTimSchema` · `auth`. [Handler aktif](<../src/app/api/v1/tim/[id]/anggota/route.ts>).

### POST /api/v1/tim/:id/anggota

Validasi/guard: `AddAnggotaTimSchema` · `auth`. [Handler aktif](<../src/app/api/v1/tim/[id]/anggota/route.ts>).

### DELETE /api/v1/tim/:id/bahan/:bahanId

Validasi/guard: `auth` · `evaluateTimBahanAccessPolicy`. [Handler aktif](<../src/app/api/v1/tim/[id]/bahan/[bahanId]/route.ts>).

### GET /api/v1/tim/:id/bahan

Validasi/guard: `AttachBahanSchema` · `auth` · `evaluateTimBahanAccessPolicy`. [Handler aktif](<../src/app/api/v1/tim/[id]/bahan/route.ts>).

### POST /api/v1/tim/:id/bahan

Validasi/guard: `AttachBahanSchema` · `auth` · `evaluateTimBahanAccessPolicy`. [Handler aktif](<../src/app/api/v1/tim/[id]/bahan/route.ts>).

### GET /api/v1/tim/:id

Validasi/guard: `UpdateTimSchema` · `auth`. [Handler aktif](<../src/app/api/v1/tim/[id]/route.ts>).

### PATCH /api/v1/tim/:id

Validasi/guard: `UpdateTimSchema` · `auth`. [Handler aktif](<../src/app/api/v1/tim/[id]/route.ts>).

### DELETE /api/v1/tim/:id

Validasi/guard: `UpdateTimSchema` · `auth`. [Handler aktif](<../src/app/api/v1/tim/[id]/route.ts>).

### GET /api/v1/tim

Validasi/guard: `TimListQuerySchema` · `CreateTimSchema` · `auth`. [Handler aktif](<../src/app/api/v1/tim/route.ts>).

### POST /api/v1/tim

Validasi/guard: `TimListQuerySchema` · `CreateTimSchema` · `auth`. [Handler aktif](<../src/app/api/v1/tim/route.ts>).

## unit-kerja

Skema validasi: `unit-kerja` (src/shared/validations/).

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/unit-kerja

Validasi/guard: `UnitKerjaListQuerySchema` · `CreateUnitKerjaSchema` · `auth`. [Handler aktif](<../src/app/api/v1/unit-kerja/route.ts>).

### POST /api/v1/unit-kerja

Validasi/guard: `UnitKerjaListQuerySchema` · `CreateUnitKerjaSchema` · `auth`. [Handler aktif](<../src/app/api/v1/unit-kerja/route.ts>).

## upload

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### POST /api/v1/upload

Validasi/guard: `auth`. [Handler aktif](<../src/app/api/v1/upload/route.ts>).

Upload maksimum10MiB dengan signature/MIME allowlist, opaque contained path, quota dan staged claim single-use. Download memakai ownership/policy, nosniff dan private,no-store. Cleanup orphan melalui cron ber-secret.

## uploads

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/uploads/:...path

Validasi/guard: `auth` · `evaluateAktivitasAccessPolicy`. [Handler aktif](<../src/app/api/v1/uploads/[...path]/route.ts>).

Upload maksimum10MiB dengan signature/MIME allowlist, opaque contained path, quota dan staged claim single-use. Download memakai ownership/policy, nosniff dan private,no-store. Cleanup orphan melalui cron ber-secret.

## wilayah

Skema validasi: `wilayah` (src/shared/validations/). Otorisasi: role-policy.

Method/path di bawah adalah ekspor handler aktif. Auth/policy tetap dijalankan handler/use case; payload mengikuti schema yang disebut, detail DTO mengikuti entity/mapper dan test kontrak.

| Method | Path | Validasi / guard dari source | Handler |
|---|---|---|---|

### GET /api/v1/wilayah/:id

Validasi/guard: `UpdateWilayahSchema` · `auth`. [Handler aktif](<../src/app/api/v1/wilayah/[id]/route.ts>).

### PATCH /api/v1/wilayah/:id

Validasi/guard: `UpdateWilayahSchema` · `auth`. [Handler aktif](<../src/app/api/v1/wilayah/[id]/route.ts>).

### DELETE /api/v1/wilayah/:id

Validasi/guard: `UpdateWilayahSchema` · `auth`. [Handler aktif](<../src/app/api/v1/wilayah/[id]/route.ts>).

### GET /api/v1/wilayah

Validasi/guard: `WilayahListQuerySchema` · `CreateWilayahSchema` · `auth`. [Handler aktif](<../src/app/api/v1/wilayah/route.ts>).

### POST /api/v1/wilayah

Validasi/guard: `WilayahListQuerySchema` · `CreateWilayahSchema` · `auth`. [Handler aktif](<../src/app/api/v1/wilayah/route.ts>).

## Catatan endpoint

Cookie Auth.js berada `/api/auth/[...nextauth]`; health di `/api/health`.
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


### Contoh kontrak

```json
{"status":"ready"}
```

Response health200 di atas;503 adalah `{"status":"unavailable"}`. Login request memakai email/password, response/token sensitif tidak boleh masuk log. Envelope V2 dan pengecualian mobile dijaga test API. `scripts/check-api-docs.mjs` membandingkan endpoint dokumentasi dengan ekspor route; jalankan saat route berubah.

## Referensi

[Database](database.md), [architecture](architecture.md), [operasi](operations.md), [AGENTS](../AGENTS.md). Authority route `src/app/api/`, schema `src/shared/validations/`, policy dan use case `src/application/`/`src/core/`; test kontrak di tests. Auth.js handler GET/POST ada pada `src/app/api/auth/[...nextauth]/route.ts`. API/mobile: tests/api dan unit boundary; jangan menghapus kontrak mobile saat halaman web bermigrasi.
