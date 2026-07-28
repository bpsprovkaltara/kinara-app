# CLAUDE.md — Panduan Mandiri Claude untuk Kinara

Panduan mandiri untuk Claude dan developer yang bekerja di repository
**Kinara**. Dokumen ini memuat konteks domain, source of truth, command,
arsitektur, invariant, keamanan, testing, dan Definition of Done tanpa
bergantung pada include atau panduan agent lain.

## Sumber Kebenaran dan Prioritas

Gunakan urutan berikut saat fakta berbeda:

1. Permintaan pengguna dan instruksi scoped yang paling dekat dengan file.
2. Implementasi/config executable: `src/`, `prisma/schema.prisma`,
   `prisma/migrations/`, `package.json`, `.github/workflows/ci.yml`, config test,
   dan `.env.example`.
3. Test kontrak di `tests/`.
4. ADR di `docs/decisions/`.
5. Panduan manusia: `GUIDE.md`, `docs/development.md`, `docs/api.md`, dan
   `docs/architecture.md`.

`docs/architecture.md` adalah path kanonis untuk narasi arsitektur. Beberapa
bagian dokumen naratif itu masih stale—diagram Redis, misalnya, menyebut cache
belum aktif, sedangkan source memakai `cacheAside()` dan versioned invalidation.
Jika terjadi konflik, source/config/test menang; perbarui dokumentasi dalam
scope task yang disetujui.

## Tujuan dan Cakupan

Kinara adalah aplikasi manajemen kinerja pegawai (BPS): hierarki IKU → Tim → RK Ketua → Proyek → Kegiatan/RK Anggota → Aktivitas, dengan siklus penugasan periodik, laporan bulanan, lampiran bukti, push notification, dan integrasi eksternal (Menara, KIPAPP).

## Arahan Khusus untuk Claude

- Baca working copy, bukan hanya `HEAD`; pertahankan edit pengguna dan agent lain.
- Untuk API Next.js, Auth.js/NextAuth, Prisma, React Query, Firebase, atau
  Playwright yang meragukan, periksa dokumentasi resmi/current sebelum memberi
  saran. Pin reasoning ke versi repository: Next.js 15.5 dan Prisma 6.19; jangan
  menerapkan perilaku Next.js 16 atau Prisma 7 tanpa verifikasi.
- Gunakan source framework hanya untuk menjawab perilaku framework; kontrak
  bisnis Kinara tetap ditentukan kode, schema, migration, policy, dan test repo.
- Dokumentasikan alasan, invariant, framework constraint, dan kontrak publik;
  jangan menarasikan baris yang sudah jelas. Komentar/JSDoc berbahasa Indonesia,
  identifier teknis mengikuti kode.
- Jika command/setup berubah, update `GUIDE.md`; jika pola lintas layer berubah,
  update `docs/architecture.md`; keputusan arsitektur yang disengaja masuk
  `docs/decisions/`. Jangan membuat file dokumentasi top-level baru tanpa scope.

## Cara Kerja (wajib)

### Pikirkan sebelum coding

- MUST menyatakan asumsi material sebelum implementasi bila permintaan ambigu.
- MUST menyebut interpretasi yang bersaing dan tradeoff, bukan memilih diam-diam.
- MUST berhenti dan bertanya bila ambiguitas memengaruhi kebenaran hasil.
- NEVER menyembunyikan kebingungan atau mengarang konteks/API yang tidak ada di repo.
- MUST menawarkan pendekatan yang lebih sederhana bila ada, dan menolak scope/kompleksitas yang tidak perlu.

### Utamakan kesederhanaan

- MUST mengimplementasikan solusi minimum yang memenuhi permintaan penuh.
- MUST NOT menambah fitur tak diminta, abstraksi spekulatif, konfigurasi prematur, abstraksi sekali-pakai, atau defensive handling untuk skenario yang mustahil menurut constraint terverifikasi (mis. field non-null di `schema.prisma`).
- Uji akhir: apakah senior engineer menganggap ini terlalu rumit? Jika ya, sederhanakan sebelum selesai.

### Perubahan terfokus

- MUST mengubah hanya file dan baris yang dibutuhkan task; pertahankan arsitektur, konvensi, dan gaya yang ada.
- MUST NOT melakukan refactor, rename, reformat, atau hapus dead code yang tidak berkaitan — laporkan terpisah.
- Hapus hanya artefak yang menjadi usang karena perubahan ini.
- Setiap baris berubah harus bisa ditelusuri langsung ke hasil yang diminta.

### Eksekusi berbasis tujuan

- MUST menurunkan task menjadi rencana `[Langkah] → verify: [cek]` yang konkret (`pnpm type-check`, `pnpm test -- <file>`, query DB), bukan "pokoknya jalan".
- Bug fix MUST dimulai dari test yang gagal dan reproducible di `tests/`.
- Perubahan validasi MUST menyertakan test untuk input tidak valid.
- Refactor MUST mempertahankan perilaku teramati — verifikasi test hijau sebelum dan sesudah.
- Iterasi sampai kriteria lulus atau ada blocker konkret yang dilaporkan.

## Perintah

Lokal memakai **pnpm** (`packageManager: pnpm@10.30.0`); CI memakai `npm ci` (kedua lockfile di-commit). Gunakan pnpm kecuali sedang mereproduksi CI.

```bash
# Pengembangan
pnpm dev                 # Dev server (port 3000)
pnpm build               # Production build
pnpm start               # Jalankan hasil build
pnpm lint                # eslint src
pnpm type-check          # tsc --noEmit

# Pengujian
pnpm test                # vitest run (unit + integration, butuh PostgreSQL)
pnpm test:watch          # vitest watch
pnpm test:unit           # vitest run --config vitest.unit.config.ts (tanpa DB)
pnpm test:ui             # Vitest UI
pnpm test:coverage       # coverage v8 (threshold 80% lines/functions/branches/statements)
pnpm test:setup          # bash scripts/test-setup.sh — siapkan DB kinara_test
pnpm test:e2e:menara     # Playwright: tests/e2e/menara-pegawai.spec.ts (chromium)

# Database (pengembangan dan test memakai PostgreSQL host-local)
pnpm db:generate         # prisma generate — WAJIB setelah ubah schema
pnpm db:migrate          # prisma migrate dev
pnpm db:migrate:deploy   # prisma migrate deploy (CI/produksi)
pnpm db:push             # push schema tanpa migration
pnpm db:seed             # tsx prisma/seed.ts
pnpm db:reset            # prisma migrate reset (DESTRUKTIF)
pnpm db:studio           # Prisma Studio (port 5555)

# Utilitas
pnpm push:test           # scripts/send-test-push.ts (butuh PUSH_TEST_ENABLED=true)
pnpm docs:annotate       # scripts/annotate-source-docs.mjs
```

`docker-compose.yml` **hanya** untuk produksi/staging (profile `production`: postgres 16-alpine, redis 7-alpine). NEVER pakai untuk dev/test.

CI nyata di `.github/workflows/ci.yml` memakai Node 22: Gitleaks → `npm ci` →
`npx prisma generate` → type-check → lint → `npx prisma migrate deploy` ke
PostgreSQL `kinara_test` → test → coverage. Jangan hapus `package-lock.json`;
perubahan dependency harus menjaga `pnpm-lock.yaml` dan `package-lock.json`
konsisten.

## Stack Teknologi (terverifikasi dari `package.json`)

| Area | Teknologi |
| ---- | --------- |
| Framework | Next.js 15.5 (App Router) + React 19 |
| Bahasa | TypeScript 5.7, `strict: true`, target ES2017 |
| Database | PostgreSQL 16 + Prisma 6.19 (UUID PK, client digenerate ke `src/infrastructure/database/prisma/generated-client/`) |
| Cache | Redis 7 via `ioredis` — dipakai aktif (`src/infrastructure/cache/cache-aside.ts`) |
| Auth | NextAuth v5 beta (JWT, Credentials) + bearer JWT mobile (`src/infrastructure/auth/mobile-jwt.ts`), bcryptjs |
| Push | `firebase-admin` (FCM) |
| Styling | Tailwind CSS 3 + shadcn/ui (Radix UI) |
| Forms | React Hook Form + Zod 3 |
| Data fetching | TanStack React Query v5 |
| Table / Chart / DnD | TanStack Table v8, Recharts 3, dnd-kit |
| Toast / Command | sonner, cmdk |
| Icons / Font | lucide-react, Geist |
| Testing | Vitest 3 + coverage v8, `vitest-mock-extended`, Playwright 1.61 (E2E) |
| Node (CI) | Node 22 |

## Arsitektur

Clean Architecture; dependency mengalir ke dalam: App → Interface
Adapters/Application → Core. Core NEVER mengimpor Next.js, Prisma, atau modul
infrastruktur. Composition root adalah satu-satunya tempat normal untuk
merangkai port core dengan adapter konkret.

```
src/
├── core/                 # Domain: entities/, repositories/ (interface), use-cases/, errors/
├── application/          # composition/ (DI wiring), policies/, services/, errors/ (re-export)
├── interface-adapters/   # http/: api-response, map-error-to-http, with-error-mapping,
│                         #        with-api-telemetry, session, unwrap, cron-auth
├── infrastructure/       # database/ (Prisma repo + client), auth/, cache/, menara/,
│                         # notifications/, uploads/
├── app/                  # Next.js App Router: (auth)/, (dashboard)/, api/v1/
├── presentation/         # components/ (ui, shared, per-domain), hooks/, providers/
├── shared/               # validations/ (Zod), lib/, utils/, constants/, config/
├── shared-kernel/        # result.ts — Result, ok, err, isOk, isErr
└── types/                # next-auth.d.ts (SessionPegawai)
```

### Route V2 (wajib untuk endpoint baru dan refactor)

1. Bungkus boundary dengan `withErrorMapping()`; pertahankan
   `withApiTelemetry()` pada route yang memang memakai telemetry.
2. Auth check melalui `auth()` untuk cookie/bearer, atau
   `isValidCronSecret()` untuk `/api/v1/cron/*`.
3. Parse body/query secara aman, lalu validasi Zod dari
   `src/shared/validations/`.
4. Otorisasi via policy di `src/application/policies/`.
5. Resolve use case dari `src/application/composition/<domain>.ts`.
6. `unwrap(await useCase.execute(...))`.
7. Setelah write/transaction sukses, invalidasi cache yang terpengaruh.
8. Balas via `ok()`, `created()`, atau `noContent()`.

Route V2 adalah boundary tipis: HTTP → auth → validasi → policy → composition
root/use case → response mapper. MUST NOT menulis try/catch manual berulang,
instansiasi repository langsung di route, menaruh bisnis di route, atau menaruh
otorisasi di `src/shared/`. Route legacy yang belum V2 tidak menjadi template.

### Pola utama

- **Repository**: interface `src/core/repositories/I<Entity>Repository.ts` (+ DTO & filter type); implementasi `src/infrastructure/database/repositories/Prisma<Entity>Repository.ts`.
- **Use case**: class di `src/core/use-cases/<domain>/<Operation>.ts`, dependency lewat constructor, mengembalikan `Promise<Result<T, AppError>>`.
- **Result**: kegagalan terduga MUST dikembalikan `err(new ValidationError(...))` dsb., NEVER di-throw dari core.
- **Immutable entity**: private props + getter; `update()` / `softDelete()` mengembalikan instance baru.
- **Soft delete**: query model yang mendukung soft delete MUST memfilter
  `deletedAt: null`; delete domain mengisi timestamp, bukan hard-delete.
- **Prisma singleton**: selalu import dari `src/infrastructure/database/prisma/client.ts`. NEVER `new PrismaClient()` di luar seed/script.
- **Transaksi**: operasi multi-langkah yang harus atomik memakai
  `prisma.$transaction()` di repository/service database, bukan di route.
  Jangan menahan transaction saat melakukan HTTP Menara/FCM.
- **API client**: `src/shared/lib/api-client.ts` (`apiGet`, `apiPost`, `apiPatch`, `apiDelete`).
- **React Query hooks**: `src/presentation/hooks/use-<domain>.ts` membungkus api-client; invalidasi cache di `onSuccess` mutation.
- **Cache**: baca berat lewat `cacheAside()` + invalidasi via `src/infrastructure/cache/api-cache-invalidation.ts`.

### Alias path (`tsconfig.json`)

```json
{
  "@/*": "src/*",
  "@/core/*": "src/core/*",
  "@/infrastructure/*": "src/infrastructure/*",
  "@/presentation/*": "src/presentation/*",
  "@/shared/*": "src/shared/*"
}
```

## Autentikasi dan Otorisasi

- Provider: NextAuth v5 Credentials (email/password, bcrypt), strategi **JWT**.
- `auth()` di `src/infrastructure/auth/auth.ts` adalah facade bersama untuk
  cookie web dan `Authorization: Bearer ...` mobile. Bearer selalu menang;
  bearer invalid MUST NOT fallback ke cookie.
- Session shape (`src/types/next-auth.d.ts`): `user.id`, `user.email`, `user.name`, `user.pegawai` = `{ id, nip, namaLengkap, jabatan, role, unitKerja? { id, code, name } }`.
- **Role hidup di `Pegawai.role`** (`OrganizationRole`) — tidak ada model Organization/OrganizationMember.
- Middleware: `middleware.ts` → `src/infrastructure/auth/middleware.ts`; path gate di `protected-paths.ts`.
  - Butuh session: `/dashboard/*`, `/api/v1/*`.
  - Dikecualikan: `/api/v1/cron/*` (auth via header `x-cron-secret`, fail-closed di handler) dan `POST /api/v1/auth/login` (login mobile).
- Bearer token mobile: `src/infrastructure/auth/bearer-auth.ts` + `mobile-jwt.ts`. Login rate limit: `login-rate-limit.ts`.
- `POST /api/v1/auth/login` adalah login mobile publik dengan pesan kegagalan
  generik; `/api/v1/auth/me` selalu membaca profil Pegawai terbaru.
- Login page: `/login`.
- Policy di `src/application/policies/`:

| File | Fungsi |
| ---- | ------ |
| `role-policy.ts` | `isPPK()`, `isAdminOrHR()`, `canAccessIKU()`, `canAccessPegawai()`, scoping filter tim |
| `access-*-policy.ts` | Traversal hierarki resource (aktivitas, kegiatan, proyek, rk-anggota, siklus, laporan-bulanan, tim-bahan) → `allowed` + `context.isOwner/isKetua` |
| `team-membership.ts` | Cek keanggotaan/ketua tim |
| `unit-scope-policy.ts` | Pembatasan berdasarkan unit kerja |

Middleware hanya gate kasar. Setiap route tetap melakukan auth dan policy
otoritatif. Route cron dikecualikan dari session gate tetapi setiap handler
MUST memanggil `isValidCronSecret(request.headers.get('x-cron-secret'))`;
`CRON_SECRET` unset, header kosong, atau mismatch harus 401/fail-closed.

Aturan akses ringkas:

- **IKU**: tulis hanya PPK; baca PPK/ADMIN_HR/ATASAN.
- **Pegawai**: tulis PPK/ADMIN_HR; baca PPK/ADMIN_HR/ATASAN.
- **RK Ketua & Proyek**: ketua tim CRUD, anggota read-only.
- **RK Anggota s.d. Aktivitas**: ketua tim CRUD semua anggota; anggota CRUD miliknya sendiri.

## Konvensi API

Base path `/api/v1/`. Pola umum: `GET/POST /resource`, `GET/PATCH/DELETE /resource/[id]`.

Sukses (`api-response.ts`):

```json
{ "success": true, "data": [] }
```

`ok(data, meta)` menyebar `meta` ke root (mis. `total`); `created()` → 201; `noContent()` → 204.

Error (`map-error-to-http.ts`):

```json
{ "error": "Validation failed", "code": "VALIDATION_ERROR", "details": [] }
```

| `AppError.code` | HTTP |
| --------------- | ---- |
| `VALIDATION_ERROR` | 400 |
| `AUTHORIZATION_ERROR` | 403 |
| `NOT_FOUND` | 404 |
| `CONFLICT` | 409 |
| `APPLICATION_ERROR` / non-AppError | 500 |

### Endpoint utama

| Domain | Route |
| ------ | ----- |
| Aktivitas | `GET/POST /aktivitas`, `/aktivitas/[id]`, `/aktivitas/bulk`, `/aktivitas/propose`, `/aktivitas/[id]/{status,submit-review,mark-reviewed,verify,approve-proposal,reject-proposal}`, `/aktivitas/[id]/lampiran`, `/aktivitas/[id]/lampiran/[lampiranId]/{approve,reject}` |
| IKU | `GET/POST /iku`, `/iku/[id]`, `/iku/[id]/revisi` (+ `/approve`, `/reject`), `/iku/[id]/turunkan`, `/iku/[id]/terima` |
| Tim | `GET/POST /tim`, `/tim/[id]`, `/tim/[id]/anggota`, `/tim/[id]/anggota/[anggotaId]`, `/tim/[id]/bahan`, `/tim/[id]/bahan/[bahanId]` |
| RK Ketua | `GET/POST /rk-ketua`, `/rk-ketua/[id]` |
| Proyek | `GET/POST /proyek`, `/proyek/[id]`, `/proyek/[id]/bahan`, `/proyek/[id]/bahan/[bahanId]` |
| Kegiatan | `GET/POST /kegiatan`, `/kegiatan/[id]`, `/kegiatan/[id]/rk-anggota` (+ `/[rkAnggotaId]`), `/kegiatan/[id]/bahan` (+ `/[bahanId]`) |
| RK Anggota | `GET/POST /rk-anggota`, `/rk-anggota/[id]`, `/rk-anggota/[id]/anggota` (+ `/[pegawaiId]`) |
| Pegawai | `GET/POST /pegawai`, `/pegawai/[id]`, `/pegawai/[id]/reset-password`, `/pegawai/[id]/toggle-active` |
| Penugasan Target | `GET/POST /penugasan-target`, `/penugasan-target/[id]/revisi` (+ `/approve`, `/reject`), `/penugasan-target/[id]/terima` |
| Siklus Penugasan | `GET/POST /siklus-penugasan`, `/siklus-penugasan/[id]/{release,close,schedule-release}` |
| Laporan Bulanan | `GET/POST /laporan-bulanan`, `GET/DELETE /laporan-bulanan/[id]` |
| Bahan | `GET/POST /bahan`, `/bahan/[id]`, `/bahan/tags`, `/bahan/fetch-metadata` |
| Notifikasi | `GET /notifications`, `POST /notifications/[id]/read`, `/device-tokens` |
| Referensi | `/jabatan`, `/jabatan/[id]`, `/kategori-pekerjaan`, `/unit-kerja`, `/wilayah`, `/wilayah/[id]`, `/periode` |
| Lain | `/dashboard/metrics`, `/search`, `/rencana-kinerja`, `/anggota-tim/check-ketua`, `/upload`, `/uploads/[...path]`, `/auth/login`, `/auth/me` |
| Integrasi | `/integrations/menara/sync`, `/integrations/menara/unit-mappings`, `/integrations/kipapp/{import,batches}`, `/integrations/kipapp/raw-payloads/[id]/reprocess` |
| Cron (`x-cron-secret`) | `/cron/penugasan/{open-cycles,release-scheduled,close-cycles,auto-assess}`, `/cron/notifikasi/deadline`, `/cron/integrations/menara`, `/cron/uploads/cleanup` |

## Integrasi Operasional

### Redis

Redis aktif, bukan sekadar service Docker. `cacheAside()` dan versioned
invalidation dipakai oleh dashboard metrics, search, serta rencana kinerja.
Tanpa `REDIS_URL` atau ketika Redis error, request harus tetap berhasil melalui
`BYPASS`; cache tidak boleh menjatuhkan API. Mutation domain terkait hanya
menginvalidasi namespace setelah write/transaction sukses.

### Menara read-only

- `MenaraClient` hanya melakukan GET snapshot/perubahan dari upstream. Jangan
  menambah write-back tanpa keputusan arsitektur eksplisit.
- Sync manual/cron menggunakan lease + fencing. Network fetch berada di luar
  transaction; repository menulis atomik per tahap. Snapshot live memerlukan
  konfirmasi eksplisit, sedangkan incremental memerlukan cursor.
- `MENARA_READ_ONLY` aktif hanya jika nilainya literal `"true"`. Saat aktif,
  create/delete Pegawai lokal ditolak dan update hanya menerima field lokal
  `role` serta `atasanId`.
- Pertahankan crosswalk unit, rekonsiliasi deaktivasi, status/summary sync, dan
  eligibility auth terbaru setelah perubahan dari Menara.

### KIPAPP

Import KIPAPP hanya untuk PPK/ADMIN_HR, memvalidasi payload, menyimpan
`KipappRawPayload`/`KipappImportBatch`, dan memakai hash payload untuk
deduplikasi payload berstatus sukses. Scope yang didukung adalah `tim_matriks`
dan `proyek`, termasuk reprocess. Pertahankan external ID, filter
`deletedAt: null`, counter `inserted/updated/skipped/failed`, status
`OK/PARTIAL/ERROR`, dan invalidasi planning cache. Pipeline memang dapat
menghasilkan `PARTIAL`; jangan mengubahnya diam-diam menjadi all-or-nothing.

### Notifikasi web dan mobile

- Notifikasi web dipersist ke PostgreSQL dan dibaca/ditandai melalui
  `/api/v1/notifications`.
- Mobile login memakai bearer JWT; token perangkat Android didaftarkan/dihapus
  melalui `/api/v1/device-tokens`.
- Bila `FIREBASE_SERVICE_ACCOUNT` tersedia, assignment, release siklus, dan
  deadline memakai `FirebasePushNotificationSender`; jika tidak,
  `NullPushNotificationSender` adalah fallback aman.
- Pertahankan batching FCM maksimal 500, cleanup token permanen invalid,
  ledger/idempotensi deadline, serta cron deadline yang fail-closed. Jangan
  mengirim push test nyata kecuali `PUSH_TEST_ENABLED=true` dan pengguna
  memang meminta.

## Database

`prisma/schema.prisma` memakai PostgreSQL, UUID PK, dan generated client custom.
MUST jalankan `pnpm db:generate` setelah setiap perubahan schema. Perubahan
schema harus memiliki migration yang direview, termasuk SQL index/backfill.
Integration test MUST memakai database bernama persis `kinara_test` melalui
`.env.test`/`DATABASE_URL`, bukan database development.

Model dengan `deletedAt` memakai soft delete dan setiap query aktif harus
memfilter `deletedAt: null`. Keunikan record aktif dijaga partial unique index
PostgreSQL `WHERE deleted_at IS NULL` dari migration
`20260718120000_soft_delete_partial_uniques`. NEVER mengembalikan pola
`@@unique([... , deletedAt])`: nilai `NULL` PostgreSQL bersifat distinct sehingga
pola itu tidak menjaga keunikan record aktif.

### Hierarki kinerja

```
PeriodeKinerja
 └── IKU (Tim mengampu 1+ IKU; Tim dibentuk setelah IKU ada)
      └── Tim (1 ketua + banyak AnggotaTim; ketua otomatis AnggotaTim)
           └── RKKetua
                └── Proyek (PIC via ProyekPIC)
                     ├── Kegiatan
                     └── RKAnggota (M2M ke Pegawai via AnggotaRKAnggota)
                          └── KegiatanRKAnggota (M2M Kegiatan ↔ RKAnggota)
                               └── Aktivitas (+ AktivitasLampiran)
```

### Enum inti

| Enum | Values |
| ---- | ------ |
| `OrganizationRole` | PPK, ADMIN_HR, ATASAN, PEGAWAI, AUDITOR |
| `JenisJabatan` | JPT, ADMINISTRATOR, PENGAWAS, PELAKSANA, FUNGSIONAL |
| `StatusPegawai` | AKTIF, CUTI, PENSIUN, PINDAH, NON_AKTIF |
| `JenisPeriode` | TAHUNAN, BULANAN |
| `PeriodeStatus` | DRAFT, AKTIF, PENILAIAN, SELESAI, LOCKED |
| `RKStatus` | DRAFT, DIAJUKAN, DISETUJUI, REVISI, FINAL |
| `StatusProyek` | DRAFT, BERJALAN, SELESAI, DIBATALKAN |
| `StatusAktivitas` | TODO, IN_PROGRESS, REVIEW, REVIEWED, REVISI, DONE, BLOCKED |
| `OriginAktivitas` | TOP_DOWN, BOTTOM_UP |
| `ApprovalStatus` | USULAN, DISETUJUI, DITOLAK |
| `TipePeriode` | PERIODIK, LINTAS_PERIODE |
| `JenisSiklus` | MINGGUAN, BULANAN |
| `StatusSiklus` | DRAFT, DIRILIS, BERJALAN, DITUTUP |
| `StatusLampiran` | PENDING, APPROVED, REJECTED |
| `DevicePlatform` | ANDROID |
| `MenaraSyncStatus` | IDLE, RUNNING, SUCCEEDED, FAILED |
| `DeadlineNotificationDeliveryStatus` | PENDING, SENT, FAILED |

Enum tambahan: `RentangNilaiAktivitas`, `JenisAktivitas`, `SatuanTarget`.

### Model kunci

| Model | Tabel | Parent | Field penting |
| ----- | ----- | ------ | ------------- |
| User | `users` | — | email, password (bcrypt), name, isActive |
| Wilayah | `wilayah` | self-ref | kode, nama, level |
| UnitKerja | `unit_kerja` | self-ref, Wilayah | code, name, level, kepalaId, parentId |
| Jabatan | `jabatan` | — | nama, jenisJabatan |
| Pegawai | `pegawai` | User, UnitKerja, Jabatan | nip, namaLengkap, jabatan, jenisJabatan, **role**, atasanId, nipBps, kipappPegawaiId, menaraPegawaiId |
| PeriodeKinerja | `periode_kinerja` | — | year, jenis, status, isActive |
| Tim | `tim` | — | name, isActive |
| AnggotaTim | `anggota_tim` | Tim, Pegawai | isKetua |
| IKU | `iku` | PeriodeKinerja, Tim? | code, name, target, timId |
| RKKetua | `rk_ketua` | IKU, Tim | code, name, status |
| Proyek / ProyekPIC | `proyek` / `proyek_pic` | RKKetua / Proyek, Pegawai | code, name, status, startDate, endDate |
| RKAnggota / AnggotaRKAnggota | `rk_anggota` / `anggota_rk_anggota` | Proyek / RKAnggota, Pegawai | code, name, status |
| Kegiatan / KegiatanRKAnggota | `kegiatan` / `kegiatan_rk_anggota` | Proyek / Kegiatan, RKAnggota | code, name, startDate, endDate |
| Aktivitas | `aktivitas` | KegiatanRKAnggota | code, name, status, dueDate, completedAt, origin, approvalStatus |
| AktivitasLampiran | `aktivitas_lampiran` | Aktivitas | statusLampiran, uploadedBy, verifiedBy |
| SiklusPenugasan | `siklus_penugasan` | — | jenis, status, startDate, endDate, scheduledReleaseAt |
| PenugasanTarget | `penugasan_target` | — | target, satuan, approvalStatus |
| LaporanBulanan | `laporan_bulanan` | Pegawai | bulan, tahun |
| Bahan (+ Proyek/Kegiatan/TimBahan) | `bahan`, `*_bahan` | — | judul, url, tags |
| StagedUpload | `staged_uploads` | Pegawai | path, dibersihkan oleh cron |
| DeviceToken | `device_tokens` | Pegawai | token, platform |
| KipappRawPayload / KipappImportBatch | `kipapp_*` | — | payload mentah + batch import |
| MenaraSyncState | `menara_sync_state` | — | status, lease sinkronisasi |
| ActivityLog | `activity_logs` | User | entityType, entityId, verb, field, oldValue, newValue |

## Frontend

Halaman di bawah `src/app/(dashboard)/` (semua butuh session):

| Route | Deskripsi |
| ----- | --------- |
| `/login` | Login (`src/app/(auth)/login`) |
| `/dashboard` | Ringkasan kinerja |
| `/iku` | Daftar IKU per periode |
| `/rk-ketua` | Rencana Kinerja Ketua Tim |
| `/proyek`, `/proyek/[id]` | Daftar & detail proyek |
| `/kegiatan` | Daftar kegiatan |
| `/rk-anggota` | Rencana Kinerja Anggota |
| `/task` | Daftar aktivitas (table/kanban/gantt/calendar) |
| `/delegasi-tugas` | Delegasi & penugasan |
| `/tim` | Manajemen tim |
| `/pegawai`, `/pegawai/[id]` | Daftar & detail pegawai |
| `/rencana-kinerja` | Overview rencana kinerja |
| `/capaian` | Capaian kinerja |
| `/bahan` | Bahan/referensi |
| `/laporan-bulanan`, `/laporan-bulanan/[id]` | Daftar & detail (print) laporan bulanan |

Komponen: `src/presentation/components/ui/` (shadcn primitives), `shared/` (DataTable, StatCard, ProgressBar, StatusBadge, PageHeader, EmptyState, AvatarGroup/Initials, FileDropzone, MultiSelectCombobox, MemberManagementPanel, dll), plus folder per-domain (`dashboard/`, `proyek/`, `task/`, `tim/`, `pegawai/`, `kegiatan/`, `bahan/`, `layout/`).

State: server state MUST lewat React Query hook di `src/presentation/hooks/`; NEVER `fetch` langsung dari komponen halaman. Form MUST React Hook Form + resolver Zod dari `src/shared/validations/`.

## Environment dan Secret

Salin `.env.example` → `.env` (test: `.env.test.example` → `.env.test`). Variabel: `DATABASE_URL`, `REDIS_URL`, `AUTH_SECRET`/`NEXTAUTH_SECRET` (harus sama, ≥32 byte), `AUTH_URL`/`NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`, `UPLOAD_DIR`, `UPLOAD_QUOTA_BYTES`, `CRON_SECRET`, `MENARA_BASE_URL`/`MENARA_API_KEY`/`MENARA_READ_ONLY`, `FIREBASE_SERVICE_ACCOUNT` (base64), `PUSH_TEST_ENABLED`/`PUSH_TEST_PEGAWAI_ID`, `API_PROFILE`.

## Keamanan

- NEVER commit secret; CI menjalankan Gitleaks pada setiap push/PR.
- Secret backend (`MENARA_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`, `CRON_SECRET`) MUST NOT diberi prefix `NEXT_PUBLIC_`.
- Endpoint cron MUST fail-closed lewat `isValidCronSecret` (`src/interface-adapters/http/cron-auth.ts`) — jangan mengandalkan middleware.
- Upload hanya masuk melalui `POST /api/v1/upload` dan hanya disajikan melalui
  `/api/v1/uploads/[...path]`. Jangan percaya nama, extension, atau MIME client:
  enforce allowlist + maksimum 10 MiB dari
  `src/shared/constants/upload.constants.ts`, lalu verifikasi signature dengan
  `detectUploadType()` di `src/infrastructure/uploads/upload-security.ts`.
- Stored path harus opaque, contained di `UPLOAD_DIR`, terikat `pegawaiId`,
  dibatasi `UPLOAD_QUOTA_BYTES`, dan dicatat sebagai `StagedUpload`. Claim wajib
  single-use; read harus lolos ownership atau policy Aktivitas; cleanup orphan
  hanya lewat cron ber-secret. Pertahankan response `X-Content-Type-Options:
  nosniff` dan `Cache-Control: private, no-store`.
- Password MUST di-hash bcrypt (`src/shared/utils/password.ts`).
- Otorisasi MUST dicek per-request di route via policy; NEVER mengandalkan penyembunyian UI.

## Pengujian

- Framework: Vitest 3 (`environment: node`, `pool: forks`, `singleFork`). Setup `tests/setup.ts`, global setup `tests/global-setup.ts` (menyiapkan DB), helper `tests/utils/`.
- Struktur: `tests/unit/` (murni, tanpa DB), `tests/api/`, `tests/integration/`, `tests/e2e/` (Playwright, dikecualikan dari vitest), `tests/fixtures/`, `tests/mocks/` (`next/server` di-alias ke `tests/mocks/next-server.ts`).
- `vitest.config.ts` mendefinisikan threshold global 80% untuk lines, functions,
  branches, dan statements; CI menjalankan `test:coverage`. Target kode
  baru/berubah adalah **≥80%**, tetapi jangan mengklaim gate per-file yang tidak
  ada: config memiliki exclusion dan `vitest.unit.config.ts` terpisah.
- Integration test MUST memakai DB `kinara_test` via `.env.test` — NEVER menunjuk DB development.
- CI (`.github/workflows/ci.yml`): gitleaks → `npm ci` → `prisma generate` → type-check → lint → `prisma migrate deploy` → `npm test` → coverage.

### Matriks pengujian

| Perubahan | Verifikasi minimum yang relevan |
| --- | --- |
| Dokumentasi saja | `git diff --check -- <file>` + cek path/command |
| Core/use case/policy | `pnpm test:unit -- tests/unit/<area>/<test>.test.ts` |
| Route/auth/cron | unit boundary terkait + test API yang relevan |
| Repository/schema/integrasi | `pnpm test:setup`, lalu integration test terarah pada `kinara_test` |
| Menara | unit service/repository/contract; `pnpm test:e2e:menara` bila flow UI berubah |
| Upload/mobile/notifikasi | unit security/service + integration terkait; tidak mengirim push nyata |
| Perubahan luas | `pnpm type-check`, `pnpm lint`, `pnpm test`, `pnpm test:coverage` |

Mulai dari test tersempit, lalu perluas sesuai risiko. Perilaku baru harus
memiliki positive dan negative path; perubahan validasi menguji input invalid;
operasi atomik menguji rollback/concurrency; integrasi menguji idempotensi dan
failure mode. Jangan memperbaiki test yang benar untuk menyembunyikan bug
implementasi.

## Deployment

`Dockerfile` (Next.js production) + Coolify — lihat `docs/deployment.md` dan `docs/deployment-coolify.md`. `UPLOAD_DIR` MUST menunjuk persistent mount di produksi.

## Data Seed

Setelah `pnpm db:seed` (`prisma/seed.ts` + `prisma/seeds/*`): UnitKerja BPS Kalimantan Utara, hierarki unit kerja, wilayah Kaltara, jabatan KIPAPP, kategori pekerjaan, periode, tim, IKU → RKKetua → Proyek → Kegiatan/RKAnggota → Aktivitas, bahan, dan siklus penugasan.

Akun demo (`prisma/seeds/demo-fixtures.ts`):

| Akun | Email | Password | Role |
| ---- | ----- | -------- | ---- |
| Admin | `admin@kinara.dev` | `admin123` | PPK |
| Ketua Tim ke-N | `ketua<N>@kinara.dev` | `ketua<N>` | ATASAN |
| Anggota ke-N | `anggota<N>@kinara.dev` | `anggota<N>` | PEGAWAI |

## Menambah Modul Domain

```
src/core/entities/<Entity>.ts                                        # entity immutable + validasi
src/core/repositories/I<Entity>Repository.ts                         # interface + DTO + filter
src/core/use-cases/<domain>/<Operation>.ts                           # use case (Result)
src/infrastructure/database/repositories/Prisma<Entity>Repository.ts # implementasi Prisma
src/application/composition/<domain>.ts                              # wiring dependency
src/application/policies/access-<domain>-policy.ts                   # bila butuh otorisasi hierarki
src/shared/validations/<domain>.validation.ts                        # Zod (create/update/filter)
src/app/api/v1/<domain>/route.ts                                     # GET list + POST
src/app/api/v1/<domain>/[id]/route.ts                                # GET + PATCH + DELETE
src/presentation/hooks/use-<domain>.ts                               # React Query
src/app/(dashboard)/<domain>/page.tsx                                # halaman
```

Query list MUST: filter `deletedAt: null`, pakai filter type repository, paginasi `skip`/`take` (`src/shared/utils/pagination.ts`).

## Dokumentasi Kode

Setiap perubahan di `src/` MUST menyertakan dokumentasi in-code secukupnya:

- Komentar singkat — workaround, constraint framework, alasan urutan operasi.
- JSDoc — export publik (hook, util, fungsi infra).
- Blok panjang — use case, auth, dan route dengan aturan bisnis/otorisasi.

Bahasa komentar **Indonesia**, identifier **Inggris**. NEVER mengomentari kode yang sudah jelas dari nama simbol.

| Sumber | Lokasi |
| ------ | ------ |
| Rule Cursor (always on) | `.cursor/rules/code-documentation.mdc` |
| Panduan lengkap | `docs/CODE_DOCUMENTATION.md` |
| Hook pengingat setelah edit | `.cursor/hooks.json` |

## Konvensi

- Bahasa Indonesia untuk nama domain, field bisnis, dan teks UI; Inggris untuk identifier teknis.
- Tabel `snake_case` via `@map`, model `PascalCase`.
- Timestamp: `createdAt`, `updatedAt`, `deletedAt`.
- Keunikan baris aktif soft-delete memakai partial unique index SQL
  `WHERE deleted_at IS NULL`, bukan `@@unique(..., deletedAt)`.
- `sortOrder` default `65535` (siap fractional indexing).
- Versioning API: `/api/v1/`.
- Perbarui `GUIDE.md` di perubahan yang sama bila menambah perintah
  `package.json`, mengubah setup, pola test, atau prosedur uji. Perbarui
  `docs/architecture.md` bila pola arsitektur berubah menyeluruh.

## Larangan

- NEVER `new PrismaClient()` di luar `prisma/` & `scripts/`.
- NEVER query model soft-delete tanpa filter `deletedAt: null`.
- NEVER menaruh import framework/Prisma di `src/core/`.
- NEVER melakukan otorisasi ad-hoc di route tanpa policy.
- NEVER menambah dependency baru untuk hal yang bisa diselesaikan dependency terpasang.
- NEVER membypass upload security, cron secret, atau fallback bearer ke cookie.
- NEVER menulis balik ke upstream Menara tanpa keputusan arsitektur eksplisit.
- NEVER membuka transaction database selama network call.
- NEVER memakai `git reset --hard`, restore perubahan orang lain, atau command
  destruktif tanpa target dan konfirmasi yang jelas.
- NEVER commit ke `main`, membuat commit, atau `git push` tanpa diminta.
- NEVER menjalankan `pnpm db:reset`, `prisma migrate reset`, `db push`, atau
  query mutasi ke database yang belum diverifikasi tanpa konfirmasi.

## Graphify

Knowledge graph tersedia di `graphify-out/`.

- Sebelum investigasi arsitektur luas, baca `graphify-out/GRAPH_REPORT.md`; bila
  `graphify-out/wiki/index.md` tersedia, gunakan sebagai navigasi awal.
- Graph adalah snapshot dan dapat tertinggal dari working copy; source tetap
  menang.
- Setelah mengubah **file kode** (bukan dokumentasi saja), rebuild:

```bash
python3 -c "from graphify.watch import _rebuild_code; from pathlib import Path; _rebuild_code(Path('.'))"
```

## Definition of Done

1. Requirement dan acceptance criteria terpenuhi tanpa scope tambahan.
2. Dependency rule, Route V2, auth/authz, soft delete, transaction, cache, dan
   kontrak integrasi yang tersentuh tetap benar.
3. Test tersempit yang relevan hijau; perubahan luas juga menjalankan
   `pnpm type-check`, `pnpm lint`, `pnpm test`, dan `pnpm test:coverage`.
4. Kode baru/berubah menargetkan coverage ≥80% dengan negative path bermakna,
   tanpa klaim gate per-file yang tidak ada.
5. Perubahan schema memiliki migration yang direview dan `pnpm db:generate`
   sudah dijalankan.
6. Secret tidak masuk diff; upload, cron, mobile, dan integrasi tetap fail-safe.
7. Dokumentasi in-code berbahasa Indonesia ditambah bila berguna;
   `GUIDE.md`, `docs/architecture.md`, atau ADR diperbarui bila relevan.
8. `git diff --check` bersih dan diff hanya berisi perubahan yang diminta.
9. Tidak ada command destruktif, commit, atau push kecuali diminta eksplisit.

<!-- SKILL-ROUTING:START -->
## Skill Routing

Katalog lengkap ada di level user dan tidak dipangkas. Blok ini cuma menunjuk
yang relevan untuk repo ini. Regenerasi: `/skill-routing`.
Terakhir diperbarui: 2026-07-28

### NOW
| Skill | Untuk apa di repo ini | Frasa pemicu |
|---|---|---|
| `superpowers:systematic-debugging` | bug lintas layer (auth → use-case → Prisma) butuh isolasi bertahap | "kenapa error", "gagal saat", "bug di halaman" |
| `mattpocock-skills:codebase-design` | siklus dominan repo ini memecah god component (1815→609 baris) | "pecah god component", "file kepanjangan", "konformkan route" |
| `everything-claude-code:postgres-patterns` | Prisma + PostgreSQL, query dashboard/read-model rawan N+1 | "query lambat", "tambah index", "N+1" |
| agent `everything-claude-code:database-reviewer` | review `schema.prisma` dan migrasi sebelum `db:migrate` | "review schema", "migrasi prisma", "cek relasi" |
| agent `everything-claude-code:security-reviewer` | RBAC role-policy, cron secret constant-time, IDOR antar-tim | "cek keamanan", "role ini boleh akses?", "audit izin" |
| agent `everything-claude-code:typescript-reviewer` | TypeScript strict, banyak boundary `unknown`/`as any` yang dibersihkan | "review tipe", "hapus as any" |
| `superpowers:test-driven-development` | Fase 4 repo ini memang test-first untuk use-case dan role-policy | "tulis test dulu", "test use-case", "TDD" |
| `everything-claude-code:e2e-testing` | `@playwright/test` + `playwright.config.ts` terpasang | "test e2e", "playwright gagal", "jalankan e2e" |
| `everything-claude-code:build-fix` | `type-check` dan `next build` sering merah setelah refactor besar | "build gagal", "typecheck merah" |
| `superpowers:writing-plans` | refactor V2 dikerjakan per fase/wave, bukan sekali jalan | "buat plan", "rencana refactor", "bagi jadi fase" |
| `superpowers:executing-plans` | melanjutkan fase yang sudah direncanakan tanpa kehilangan urutan | "lanjut fase", "kerjakan wave berikutnya" |
| `everything-claude-code:refactor-clean` | sisa kode mati setelah pemecahan komponen | "hapus kode mati", "bersihkan sisa refactor" |
| `graphify` | `graphify-out/` ada; codebase besar, peta komunitas membantu orientasi | "rebuild graph", "peta kode" |
| `superpowers:verification-before-completion` | DoD + matriks test panjang di `CLAUDE.md` | "sudah selesai?", "cek DoD" |
| `commit-commands:commit` | Conventional Commits berbahasa Indonesia | "commit", "buat commit" |

### LATER
- `everything-claude-code:hexagonal-architecture` — aktifkan kalau Route V2 diperluas jadi port/adapter eksplisit seperti Menara.
- agent `everything-claude-code:performance-optimizer` — aktifkan kalau ada halaman dengan TTFB > 1s atau bundle melewati budget.
- `everything-claude-code:docker-patterns` — aktifkan saat menyentuh `Dockerfile`/`docker-compose.yml` untuk rilis.
- `impeccable` dan `ui-ux-pro-max` — aktifkan saat siklus kerja bergeser ke polish UI; sekarang dominan refactor arsitektur.
- `mattpocock-skills:domain-modeling` — aktifkan kalau menambah agregat domain baru, bukan memecah yang sudah ada.
- agent `everything-claude-code:silent-failure-hunter` — aktifkan kalau muncul `catch` kosong atau fallback diam di review.
- `everything-claude-code:test-coverage` — kalah dari TDD untuk sekarang; aktifkan kalau coverage gate dipasang di CI.

### NEVER
Bahasa lain (Go, Rust, Java/Spring, Kotlin, C++, C#, Python, Perl, Dart/Flutter, Swift), mobile native, domain bisnis lain (healthcare, logistik, finance, energy, customs, investor/market research, web3/DeFi) — tetap terpasang untuk proyek lain.

### BROKEN
- `everything-claude-code:docs-lookup` (agent) — frontmatter `tools:` menyebut `mcp__context7__*`, nama nyata di harness `mcp__plugin_everything-claude-code_context7__*`; agent tidak bisa memanggil MCP-nya.
- `~/.claude/skills/learned/` — direktori kosong tanpa `SKILL.md`, tidak pernah termuat.
- Sebagian besar command `everything-claude-code:*` (mis. `jira`, `instinct-*`, `pm2`) tidak punya `description`, jadi tidak pernah tersaring otomatis — panggil eksplisit atau abaikan.
<!-- SKILL-ROUTING:END -->
