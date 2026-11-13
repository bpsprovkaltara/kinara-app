# Panduan Agent — Kinara

Aplikasi manajemen kinerja pegawai BPS. Berlaku untuk seluruh repositori, agent
mana pun. Perubahan sekecil mungkin, jaga perilaku yang tidak diminta, buktikan
dengan pemeriksaan yang benar-benar dijalankan.

Hierarki domain: Periode Kinerja → IKU → Tim → RK Ketua → Proyek →
Kegiatan/RK Anggota → Aktivitas, ditambah siklus penugasan, laporan bulanan,
lampiran bukti, notifikasi, klien mobile, serta integrasi Menara dan KIPAPP.

## Arsitektur

Next.js 16.2 App Router (Cache Components) + React 19.2, TypeScript 5.7 strict.
PostgreSQL 16 + Prisma 6.19, client digenerate ke
`src/infrastructure/database/prisma/generated-client/`. Redis 7 via `ioredis`.
NextAuth v5 beta (Credentials/JWT) untuk web, bearer JWT mobile, bcryptjs.
`firebase-admin` untuk FCM. TanStack React Query v5, React Hook Form + Zod 3,
Tailwind CSS 3 + shadcn/ui. Vitest 3 dan Playwright 1.61.

Clean Architecture, dependency mengalir ke dalam:
`App → Interface Adapters/Application → Core`.

| Direktori | Isi |
|---|---|
| `src/core/` | entities, repository **interface**, use case, errors |
| `src/application/` | `composition/` (DI wiring), `policies/`, `services/` |
| `src/interface-adapters/http/` | `api-response`, `map-error-to-http`, `with-error-mapping`, `with-api-telemetry`, `session`, `unwrap`, `cron-auth` |
| `src/infrastructure/` | Prisma, auth, cache, Menara, notifications, uploads |
| `src/app/` | App Router: `(auth)/`, `(dashboard)/`, `api/v1/` |
| `src/presentation/` | components, hooks, providers |
| `src/shared/` · `src/shared-kernel/` | validations Zod, lib, utils, constants · `result.ts` |

- `src/core/` **tidak boleh** mengimpor Next.js, Prisma, atau modul infrastructure.
- Use case mengembalikan `Promise<Result<T, AppError>>`; kegagalan terduga
  dikembalikan sebagai `err(...)`, **jangan di-throw** dari core.
- Entity immutable: `update()`/`softDelete()` mengembalikan instance baru.
- Repository interface di `src/core/repositories/I<Entity>Repository.ts`,
  implementasi di `src/infrastructure/database/repositories/Prisma<Entity>Repository.ts`.
- **Selalu impor Prisma singleton** dari
  `src/infrastructure/database/prisma/client.ts` — jangan `new PrismaClient()`
  di luar `prisma/` dan `scripts/`.
- Wiring dependency hanya di `src/application/composition/`; route tidak boleh
  menginstansiasi adapter/repository sendiri.
- Operasi multi-langkah yang harus atomik memakai `prisma.$transaction()` di
  repository/service database, **bukan** di route. **Jangan menahan transaksi
  selama network call** ke Menara/FCM.

Menambah modul domain mengikuti urutan file: entity → repository interface →
use case → Prisma repository → `application/composition/<domain>.ts` →
`access-<domain>-policy.ts` bila butuh otorisasi hierarki → Zod validation →
`app/api/v1/<domain>/route.ts` dan `[id]/route.ts` → hook React Query →
halaman `(dashboard)/`.

## Sumber kebenaran

(1) permintaan pengguna dan instruksi scoped terdekat dengan file;
(2) implementasi dan config executable — `src/`, `prisma/schema.prisma`,
`prisma/migrations/`, `package.json`, `.github/workflows/ci.yml`, config test,
`.env.example`; (3) test kontrak di `tests/`; (4) ADR di `docs/decisions/`;
(5) `docs/README.md` sebagai indeks dokumentasi manusia.

**Working copy mengalahkan `HEAD`.** Working tree dapat berisi pekerjaan orang
lain — jangan reset, restore, atau mengganti file dari `HEAD`.

Dua contoh drift yang masih hidup dan sering menyesatkan: `docs/architecture.md`
punya diagram yang menyebut Redis belum aktif padahal source sudah memakai
`cacheAside()`; dan `middleware.ts` sudah **tidak ada** — gate kasar sekarang
`proxy.ts` di root. Bila konflik: implementasi/config/test menang, dokumen
diperbarui dalam scope yang disetujui.

Jangan mengarang konteks, API, script, endpoint, atau gate CI.

## Perintah

Lokal memakai **bun** (`packageManager: bun@1.3.14`). Kontrak script dan lane
test ada di `docs/testing.md`.

```bash
bun run dev · bun run build · bun run start
bun run check          # lint + typecheck + test:unit
bun run lint · bun run typecheck
bun run test:unit      # project Vitest unit, tanpa DB
bun run test:integration  # project integration, DB kinara_<slug>_test
bun run test           # unit + integration
bun run test:coverage  # gate CI: threshold global + gate 80% kode server dan Menara
bun run test:watch · bun run test:ui
bun run test:setup     # scripts/test-setup.sh — .env.test, dependency, Prisma client
bun run test:e2e       # Playwright headless: login + matriks role + axe + Menara
bun run test:e2e:menara   # alias test:e2e yang difilter ke spec Menara

bun run db:generate · bun run db:migrate · bun run db:migrate:deploy
bun run db:seed · bun run db:studio
bun run push:test      # butuh PUSH_TEST_ENABLED=true
bun run docs:annotate
```

Lockfile tunggal `bun.lock`; CI dan Dockerfile memakai `bun install --frozen-lockfile`
(`preinstall` menolak package manager lain). Jangan membuat atau meng-commit
lockfile package manager lain.

`docker-compose.yml` **hanya** untuk produksi/staging (profile `production`).
Jangan dipakai untuk dev/test.

Jangan menjalankan `bun run db:reset`, `prisma migrate reset`, `bun run db:push`, atau
query mutasi ke database yang belum diverifikasi tanpa konfirmasi eksplisit.

## Invariant dan alur

### Route V2

Endpoint baru atau refactor endpoint mengikuti urutan:
`withErrorMapping()` → auth (`auth()` untuk cookie/bearer, atau
`isValidCronSecret()` untuk `/api/v1/cron/*`) → parse aman + validasi Zod dari
`src/shared/validations/` → policy dari `src/application/policies/` → resolve use
case dari `src/application/composition/<domain>.ts` →
`unwrap(await useCase.execute(...))` → invalidasi cache setelah write sukses →
balas `ok()`/`created()`/`noContent()`.

Route V2 adalah boundary tipis. **Jangan** menulis try/catch manual berulang,
menginstansiasi repository langsung di route, menaruh logika bisnis di route,
atau menaruh otorisasi di `src/shared/`. Route legacy yang belum V2 **bukan**
template.

Kontrak response — sukses `{ "success": true, "data": ... }` (`ok(data, meta)`
menyebar `meta` ke root, mis. `total`; `created()` → 201; `noContent()` → 204).
Error `{ "error", "code", "details"? }` dengan pemetaan `VALIDATION_ERROR` 400,
`AUTHORIZATION_ERROR` 403, `NOT_FOUND` 404, `CONFLICT` 409,
`APPLICATION_ERROR`/non-`AppError` 500.

Query list wajib memfilter `deletedAt: null`, memakai filter type repository, dan
memakai paginasi `skip`/`take` dari `src/shared/utils/pagination.ts`.

Server state di frontend **wajib** lewat React Query hook di
`src/presentation/hooks/` yang membungkus `src/shared/lib/api-client.ts` —
jangan `fetch` langsung dari komponen halaman. Form wajib React Hook Form +
resolver Zod. Ikuti komponen shadcn/ui dan komponen shared yang sudah ada
sebelum membuat pola UI baru.

### Auth, otorisasi, dan cron

`auth()` di `src/infrastructure/auth/auth.ts` adalah facade bersama untuk cookie
NextAuth dan `Authorization: Bearer ...` mobile. **Bearer selalu menang, dan
bearer invalid tidak boleh fallback ke cookie.** `POST /api/v1/auth/login`
adalah login mobile publik dengan rate limit dan pesan kegagalan generik;
`/api/v1/auth/me` selalu membaca profil Pegawai terbaru.

**Role hidup di `Pegawai.role` (`OrganizationRole`)** — tidak ada model
Organization/OrganizationMember terpisah.

`proxy.ts` di root → `src/infrastructure/auth/middleware.ts`, dengan path gate di
`protected-paths.ts`. Butuh session: `/dashboard/*` dan `/api/v1/*`.
Dikecualikan: `/api/v1/cron/*` dan `POST /api/v1/auth/login`. **Proxy hanya gate
kasar** — setiap route tetap melakukan auth dan policy otoritatif per request,
dan penyembunyian UI bukan otorisasi.

Setiap handler cron **wajib** memanggil
`isValidCronSecret(request.headers.get('x-cron-secret'))`. `CRON_SECRET` unset,
header kosong, atau mismatch harus selalu 401/fail-closed — jangan mengandalkan
proxy.

Policy di `src/application/policies/`: `role-policy.ts` (`isPPK()`,
`isAdminOrHR()`, `canAccessIKU()`, `canAccessPegawai()`, scoping filter tim) ·
`access-*-policy.ts` (traversal hierarki resource → `allowed` +
`context.isOwner/isKetua`) · `team-membership.ts` · `unit-scope-policy.ts`.

Aturan akses ringkas: **IKU** tulis hanya PPK, baca PPK/ADMIN_HR/ATASAN ·
**Pegawai** tulis PPK/ADMIN_HR, baca PPK/ADMIN_HR/ATASAN · **RK Ketua & Proyek**
ketua tim CRUD, anggota read-only · **RK Anggota s.d. Aktivitas** ketua tim CRUD
semua anggota, anggota CRUD miliknya sendiri.

### Database dan soft delete

`prisma/schema.prisma` (PostgreSQL, UUID PK) adalah sumber kebenaran skema,
enum, dan relasi — jangan menyalinnya ke dokumen ini. Jalankan `bun run db:generate`
setelah setiap perubahan schema, dan sertakan migration yang direview, terutama
SQL index dan backfill.

**Soft delete adalah invariant** untuk model yang punya `deletedAt`: setiap query
aktif memfilter `deletedAt: null`, dan delete domain mengisi timestamp, bukan
hard delete. Keunikan record aktif dijaga **partial unique index PostgreSQL**
`WHERE deleted_at IS NULL` dari migration
`20260718120000_soft_delete_partial_uniques`. **Jangan mengembalikan pola
`@@unique([…, deletedAt])`** — `NULL` di PostgreSQL bersifat distinct sehingga
pola itu tidak menjaga keunikan record aktif.

Konvensi: tabel `snake_case` via `@map`, model `PascalCase`, timestamp
`createdAt`/`updatedAt`/`deletedAt`, `sortOrder` default `65535` (siap
fractional indexing), versioning API `/api/v1/`. Operasi atomik seperti release
siklus, membership, dan bulk delegation harus menjaga transaction boundary dan
perilaku rollback.

Integration test **wajib** memakai DB uji per worktree `kinara_<slug>_test`
yang dibuat global setup dari `TEST_DATABASE_URL` — bukan database development.
Detail di [testing](docs/testing.md).

### Integrasi

- **Redis** — `cacheAside()` dan versioned invalidation aktif di dashboard
  metrics, search, dan rencana kinerja. Tanpa `REDIS_URL` atau saat Redis gagal,
  request **harus tetap berjalan** dengan status `BYPASS`; cache tidak boleh
  menjatuhkan API. Invalidasi hanya setelah write/transaksi sukses.
- **Menara (read-only)** — `MenaraClient` hanya GET snapshot/perubahan dari
  upstream; **jangan menambah write-back** tanpa keputusan arsitektur eksplisit.
  Sync manual/cron memakai lease + fencing; HTTP upstream di luar transaksi,
  repository menulis atomik per tahap. Snapshot live butuh konfirmasi eksplisit,
  incremental butuh cursor. `MENARA_READ_ONLY` aktif **hanya** untuk literal
  `"true"`; saat aktif, create/delete Pegawai lokal ditolak dan update hanya
  menerima field lokal `role` dan `atasanId`. Pertahankan crosswalk unit,
  rekonsiliasi deaktivasi, dan status/summary sync.
- **KIPAPP** — hanya PPK/ADMIN_HR. Memvalidasi envelope, menyimpan
  `KipappRawPayload`/`KipappImportBatch`, lalu memproses scope `tim_matriks`,
  `proyek` (Proyek + PIC saja), dan `rk_proyek` (satu `RKAnggota` per
  `rkproyekid`; `kipappAnggotaId` adalah referensi non-unik). Setiap entri
  divalidasi dan ditulis dalam transaksinya sendiri; detail gagal di
  `errorDetails`. Raw sukses dengan konteks sama dipakai ulang **dan dievaluasi
  ulang** (last-sync-wins), bukan dilewati. Raw diproses di bawah lease
  ber-fencing; raw yang sedang diproses → 409. Pertahankan external ID, filter
  `deletedAt: null`, penolakan ID KIPAPP soft-deleted, counter
  `inserted/updated/skipped/failed`, status `OK/PARTIAL/ERROR`, dan invalidasi
  planning cache. **Pipeline memang dapat menghasilkan `PARTIAL` — jangan
  diam-diam mengubahnya jadi all-or-nothing.** RK kasar importer lama dicutover
  lewat `scripts/kipapp-legacy-rk-cutover.ts` (preflight read-only, apply butuh
  pemetaan yang direview).
- **Notifikasi** — web dipersist ke PostgreSQL lewat `/api/v1/notifications`;
  token Android didaftarkan/dihapus lewat `/api/v1/device-tokens`. Bila
  `FIREBASE_SERVICE_ACCOUNT` tersedia, assignment, release siklus, dan deadline
  memakai `FirebasePushNotificationSender`; jika tidak,
  `NullPushNotificationSender` adalah fallback aman. Pertahankan batching FCM
  maksimal 500 token, cleanup token permanen invalid, ledger/idempotensi
  deadline, dan cron deadline yang fail-closed. Jangan mengirim push nyata
  kecuali `PUSH_TEST_ENABLED=true` **dan** user memang memintanya.

## Keamanan dan kontrak

- Jangan commit secret; CI menjalankan **Gitleaks** pada setiap push/PR. Secret
  backend (`MENARA_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`, `CRON_SECRET`) **tidak
  boleh** berprefix `NEXT_PUBLIC_`. Password wajib di-hash bcrypt lewat port
  `PasswordHasher` (`src/core/ports/`), adapter `src/infrastructure/auth/BunPasswordHasher.ts`.
- Environment (`.env.example` → `.env`, test `.env.test.example` → `.env.test`):
  `DATABASE_URL`, `REDIS_URL`, `AUTH_SECRET`/`NEXTAUTH_SECRET` (harus sama, >=32
  byte), `AUTH_URL`/`NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`, `UPLOAD_DIR`,
  `UPLOAD_QUOTA_BYTES`, `CRON_SECRET`,
  `MENARA_BASE_URL`/`MENARA_API_KEY`/`MENARA_READ_ONLY`,
  `FIREBASE_SERVICE_ACCOUNT` (base64),
  `PUSH_TEST_ENABLED`/`PUSH_TEST_PEGAWAI_ID`, `API_PROFILE`.
- **Upload** hanya lewat `POST /api/v1/upload`; download hanya lewat
  `/api/v1/uploads/[...path]`. Jangan percaya nama, extension, atau MIME dari
  client: terapkan allowlist dan maksimum 10 MiB dari
  `src/shared/constants/upload.constants.ts`, lalu verifikasi signature dengan
  `detectUploadType()` di `src/infrastructure/uploads/upload-security.ts`.
  Simpan dengan nama opaque, contained di `UPLOAD_DIR`, terikat `pegawaiId`,
  dibatasi `UPLOAD_QUOTA_BYTES`, dan tercatat sebagai `StagedUpload`. Claim wajib
  **single-use**; read harus lolos ownership atau policy Aktivitas; cleanup
  orphan hanya lewat cron ber-secret. Response file wajib tetap
  `X-Content-Type-Options: nosniff` dan `Cache-Control: private, no-store` —
  jangan expose filesystem atau menerima path traversal.

## Cara kerja

- Nyatakan asumsi material sebelum implementasi bila permintaan ambigu; sebut
  interpretasi yang bersaing dan trade-off-nya, jangan memilih diam-diam.
  Berhenti dan bertanya bila ambiguitas memengaruhi kebenaran hasil.
- Pilih solusi minimum yang memenuhi permintaan penuh. Jangan menambah fitur tak
  diminta, abstraksi spekulatif, konfigurasi prematur, atau defensive handling
  untuk skenario yang mustahil menurut constraint terverifikasi (mis. field
  non-null di `schema.prisma`).
- Ubah hanya file dan baris yang dibutuhkan; jangan refactor, rename, reformat,
  atau menghapus dead code yang tidak diminta — laporkan terpisah. Setiap baris
  berubah harus bisa ditelusuri ke hasil yang diminta.
- Turunkan task menjadi rencana `[Langkah] → verify: [cek]` yang konkret. Bug fix
  dimulai dari test gagal yang reproducible di `tests/`; perubahan validasi wajib
  punya test input tidak valid; refactor wajib menjaga perilaku teramati
  (verifikasi hijau sebelum dan sesudah).
- **Jangan mengandalkan ingatan model untuk API framework.** Pin reasoning ke
  versi repositori — Next.js 16.2, Prisma 6.19, NextAuth v5 beta — dan periksa
  dokumentasi resmi versi aktif untuk Next.js, Auth.js/NextAuth, Prisma, React
  Query, Firebase, atau Playwright. Source framework hanya menjawab perilaku
  framework; kontrak bisnis Kinara tetap ditentukan kode, schema, migration,
  policy, dan test repo ini.
- Setiap perubahan di `src/` menyertakan dokumentasi in-code secukupnya: komentar
  singkat untuk workaround, constraint framework, atau alasan urutan operasi;
  JSDoc untuk export publik; blok panjang untuk use case, auth, dan route dengan
  aturan bisnis/otorisasi. **Bahasa komentar Indonesia, identifier Inggris.**
  Jangan mengomentari kode yang sudah jelas dari nama simbol. Panduan lengkap di
  `docs/CODE_DOCUMENTATION.md`.
- Bahasa UI dan istilah domain Indonesia; identifier teknis Inggris.
- Jangan menambah dependency baru untuk hal yang bisa diselesaikan dependency
  terpasang. Jangan membuat file dokumentasi top-level baru tanpa scope.

## Verifikasi

| Perubahan | Verifikasi minimum |
|---|---|
| Dokumentasi saja | `git diff --check -- <file>` + cek path/command terhadap source |
| Core/use case/policy | `bun run test:unit tests/unit/<area>/<test>.test.ts` |
| Route/auth/cron | unit boundary terkait + test API relevan |
| Repository/schema/integrasi | `bun run test:setup`, lalu `bun run test:integration <file>` (DB `kinara_<slug>_test`) |
| Menara | unit service/repository/contract; `bun run test:e2e:menara` bila flow UI berubah |
| Upload/mobile/notifikasi | unit security/service + integration; jangan kirim push nyata tanpa opt-in |
| Cepat | `bun run check` |
| Perubahan luas | `bun run check`, `bun run test:integration`, `bun run test:coverage`, `bun run test:e2e` |

Vitest 4, satu `vitest.config.ts` dengan project `unit` (`tests/unit/`, **tanpa
DB**) dan `integration` (`tests/api/`, `tests/integration/`, DB
`kinara_<slug>_test`, berurutan). `environment: node`, `pool: forks`. Setup
`tests/setup.ts`, global setup `tests/global-setup.ts` (project integration),
helper `tests/utils/`, mock `next/server` di-alias ke
`tests/mocks/next-server.ts`. `tests/e2e/` adalah Playwright di Node 24
(`.node-version`) dan dikecualikan dari Vitest. Lint test (§5b workspace) error,
bukan warning; untuk `Result` pakai `assertOk`/`assertErr` dari
`tests/utils/result-assertions.ts`.

Coverage menghitung seluruh `src/`. Threshold global = floor baseline (lihat
`docs/testing.md`), ditambah gate 80% untuk kode server dan integrasi Menara;
CI menjalankan `test:coverage`. Target kode baru/berubah >=80%. Mulai dari test
tersempit lalu perluas sesuai risiko. Perilaku baru butuh positive **dan** negative path;
operasi atomik menguji rollback/concurrency; integrasi menguji idempotensi dan
failure mode. **Jangan memperbaiki test yang benar untuk menyembunyikan bug
implementasi.**

## Definition of Done

Requirement dan acceptance criteria terpenuhi tanpa scope tambahan · dependency
rule, Route V2, auth/authz, soft delete, transaction, cache, dan kontrak
integrasi yang tersentuh tetap benar · test tersempit yang relevan hijau, dan
perubahan luas juga menjalankan typecheck, lint, suite, serta coverage · kode
baru/berubah menargetkan coverage >=80% dengan negative path bermakna, tanpa
klaim gate per-file yang tidak ada · perubahan schema punya migration yang
direview dan `bun run db:generate` sudah dijalankan · secret tidak masuk diff, dan
upload/cron/mobile/integrasi tetap fail-safe · dokumentasi in-code berbahasa
Indonesia ditambah hanya untuk alasan, constraint, atau kontrak publik, dengan
`GUIDE.md`/`docs/architecture.md`/ADR diperbarui bila sumber itu memang berubah ·
`git diff --check` bersih dan diff hanya berisi perubahan yang diminta · tidak
ada command destruktif, commit, atau push kecuali diminta eksplisit.

## Workflow lintas-agent

- Baca `../../WORKFLOW.md` sebelum memulai perubahan.
- Untuk detail mode/scope dan quality gate, buka `../../PLAYBOOKS.md` bila relevan.
- Berlaku sama di Claude Code dan OpenCode — keduanya membaca file ini dan
  skill di `.claude/skills/`. Jangan menganggap capability tool tersedia tanpa
  memeriksa runtime aktif.
- OpenCode tidak memuat `../../WORKFLOW.md` otomatis; baca sendiri saat memulai.

## Rujukan

[Testing](docs/testing.md) memuat DB uji per worktree. `docs/README.md` adalah indeks dokumentasi mendalam — arsitektur naratif, API,
database, development, deployment, runbook, konvensi dokumentasi kode, dan ADR.
Setup dan pengujian ada di `GUIDE.md`. Skema, enum, model, dan relasi dibaca
langsung dari `prisma/schema.prisma`; daftar endpoint dari `src/app/api/v1/**`
dan `docs/api.md`; akun seed demo dari `prisma/seeds/demo-fixtures.ts`.

<!-- SKILL-ROUTING:START -->
## Skills

Skill khusus repo ini ada di `.claude/skills/` dan otomatis terbaca Claude Code
maupun OpenCode saat sesi dibuka dari root repo ini. Skill metodologi (Superpowers,
`documentation-lookup`, dll.) global — tidak diulang di sini.

| Skill | Pakai untuk |
|---|---|
| `e2e-testing` | Playwright E2E: Page Object Model, konfigurasi, integrasi CI |
| `impeccable` | Review dan perbaikan UI/UX: hierarki visual, aksesibilitas, motion, state kosong |
| `prisma-cli` | CLI Prisma: migrate, generate, db push, seed |
| `prisma-client-api` | Query Prisma Client: relasi, transaksi, tipe |
| `shadcn` | Menambah/menyesuaikan komponen shadcn, `components.json`, registry |
| `tanstack-query` | TanStack Query: caching, invalidation, mutation, server state |
| `vercel-react-best-practices` | Performa React/Next: pola render, data fetching, ukuran bundle |
<!-- SKILL-ROUTING:END -->

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
