# Panduan Agent — Kinara

Aplikasi manajemen kinerja pegawai BPS. Berlaku untuk seluruh repositori, agent
mana pun. Perubahan sekecil mungkin, jaga perilaku yang tidak diminta, buktikan
dengan pemeriksaan yang benar-benar dijalankan.

Hierarki domain: Periode Kinerja → IKU → Tim → RK Ketua → Proyek →
Kegiatan/RK Anggota → Aktivitas, ditambah siklus penugasan, laporan bulanan,
lampiran bukti, notifikasi, klien mobile, serta integrasi Menara dan KIPAPP.

## Identitas proyek

Kinara mengelola kinerja pegawai BPS dari periode dan IKU sampai aktivitas dan bukti. Aplikasi web melayani ASN serta API bearer untuk klien Android.

## Stack

Next.js 16.3.3 App Router (Cache Components) + React 19.2.8, TypeScript 5.9.3 strict.
PostgreSQL 16 + Prisma 7.8 (driver adapter `@prisma/adapter-pg`, config CLI di
`prisma.config.ts`), client digenerate ke
`src/infrastructure/database/prisma/generated/` dengan barrel kompatibilitas di
`generated-client.ts`. Redis 7 via `ioredis`.
NextAuth v5 beta (Credentials/JWT) untuk web, bearer JWT mobile, bcryptjs.
`firebase-admin` untuk FCM. TanStack React Query v5, React Hook Form + Zod 4,
Tailwind CSS 3 + shadcn/ui. Vitest 3 dan Playwright 1.61.



Versi resolved dibaca dari seluruh dokumen YAML `pnpm-lock.yaml`: Next.js 16.3.3, React 19.2.8, TypeScript 5.9.3, Prisma CLI/client 7.8.0; adapter PostgreSQL 7.10.0, Tailwind 3.4.19, Vitest 3.2.6. Docker dan CI Node 22; Compose PostgreSQL 16 + Redis 7.

`packageManager` working tree mem-pin pnpm 12.6.0. Docker Kinara masih menyiapkan pnpm 10.30.0 secara eksplisit; perbedaan ini tercatat, manifest/lock WIP tidak ditimpa.

## Perintah

Lokal memakai **pnpm** (`packageManager: pnpm@12.6.0`).

```bash
pnpm dev · pnpm build · pnpm start
pnpm lint · pnpm type-check
pnpm test              # vitest run, unit + integration, butuh PostgreSQL
pnpm test:unit         # vitest.unit.config.ts, tanpa DB
pnpm test:coverage · pnpm test:watch · pnpm test:ui
pnpm test:setup        # scripts/test-setup.sh — siapkan DB kinara_test
pnpm test:e2e:menara   # Playwright chromium

pnpm db:generate · pnpm db:migrate · pnpm db:migrate:deploy
pnpm db:seed · pnpm db:studio
pnpm push:test         # butuh PUSH_TEST_ENABLED=true
pnpm docs:annotate
```

Lockfile tunggal `pnpm-lock.yaml` (+ `pnpm-workspace.yaml` untuk
`ignoredBuiltDependencies`); CI dan Dockerfile memakai pnpm
(`pnpm install --frozen-lockfile`). Jangan membuat atau meng-commit lockfile
package manager lain.

`docker-compose.yml` **hanya** untuk produksi/staging (profile `production`).
Jangan dipakai untuk dev/test.

Jangan menjalankan `pnpm db:reset`, `prisma migrate reset`, `pnpm db:push`, atau
query mutasi ke database yang belum diverifikasi tanpa konfirmasi eksplisit.

## Sumber kebenaran

(1) permintaan pengguna dan instruksi scoped terdekat dengan file;
(2) implementasi dan config executable — `src/`, `prisma/schema.prisma`,
`prisma/migrations/`, `package.json`, `.github/workflows/ci.yml`, config test,
`.env.example`; (3) test kontrak di `tests/`; (4) ADR di `docs/decisions/`;
(5) peta dokumentasi di `README.md` — rincian di `docs/architecture.md`,
    `docs/operations.md`, `docs/development.md`, ADR, dan `docs/api.md`.

**Working copy mengalahkan `HEAD`.** Working tree dapat berisi pekerjaan orang
lain — jangan reset, restore, atau mengganti file dari `HEAD`.

Jangan mengarang konteks, API, script, endpoint, atau gate CI.

## Struktur / Lapisan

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

Data awal halaman web diambil **Server Component** langsung lewat
`application/composition/` (+ `unwrap()`), dengan paritas otorisasi route —
jangan `fetch` ke route handler sendiri dan jangan `useQuery` dari
`page.tsx`/`layout.tsx` (dipagari lint). Mutasi klien web tetap lewat route
handler `/api/v1/**` via React Query hook di `src/presentation/hooks/` yang
membungkus `src/shared/lib/api-client.ts`, lalu `router.refresh()`. React
Query hanya untuk kebutuhan klien sejati — polling, optimistic update,
infinite scroll, autocomplete. Kontrak lengkap: `docs/architecture.md`.
Form wajib React Hook Form + resolver Zod. Ikuti komponen shadcn/ui dan
komponen shared yang sudah ada sebelum membuat pola UI baru.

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
enum, dan relasi — jangan menyalinnya ke dokumen ini. Jalankan `pnpm db:generate`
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

Integration test **wajib** memakai database bernama persis `kinara_test` lewat
`.env.test`/`DATABASE_URL` — bukan database development.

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
- **KIPAPP** — hanya PPK/ADMIN_HR. Memvalidasi payload, menyimpan
  `KipappRawPayload`/`KipappImportBatch`, memakai hash payload untuk deduplikasi
  payload sukses, mendukung scope `tim_matriks` dan `proyek` plus reprocess.
  Pertahankan external ID, filter `deletedAt: null`, counter
  `inserted/updated/skipped/failed`, status `OK/PARTIAL/ERROR`, dan invalidasi
  planning cache. **Pipeline memang dapat menghasilkan `PARTIAL` — jangan
  diam-diam mengubahnya jadi all-or-nothing.**
- **Notifikasi** — web dipersist ke PostgreSQL lewat `/api/v1/notifications`;
  token Android didaftarkan/dihapus lewat `/api/v1/device-tokens`. Bila
  `FIREBASE_SERVICE_ACCOUNT` tersedia, assignment, release siklus, dan deadline
  memakai `FirebasePushNotificationSender`; jika tidak,
  `NullPushNotificationSender` adalah fallback aman. Pertahankan batching FCM
  maksimal 500 token, cleanup token permanen invalid, ledger/idempotensi
  deadline, dan cron deadline yang fail-closed. Jangan mengirim push nyata
  kecuali `PUSH_TEST_ENABLED=true` **dan** user memang memintanya.

## Keamanan

- Jangan commit secret; CI menjalankan **Gitleaks** pada setiap push/PR. Secret
  backend (`MENARA_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`, `CRON_SECRET`) **tidak
  boleh** berprefix `NEXT_PUBLIC_`. Password wajib di-hash bcrypt
  (`src/shared/utils/password.ts`).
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
  versi repositori — Next.js 16.3.3, Prisma 7.8, NextAuth v5 beta — dan periksa
  dokumentasi resmi versi aktif untuk Next.js, Auth.js/NextAuth, Prisma, React
  Query, Firebase, atau Playwright. Source framework hanya menjawab perilaku
  framework; kontrak bisnis Kinara tetap ditentukan kode, schema, migration,
  policy, dan test repo ini.
- Setiap perubahan di `src/` menyertakan dokumentasi in-code secukupnya: komentar
  singkat untuk workaround, constraint framework, atau alasan urutan operasi;
  JSDoc untuk export publik; blok panjang untuk use case, auth, dan route dengan
  aturan bisnis/otorisasi. **Bahasa komentar Indonesia, identifier Inggris.**
  Jangan mengomentari kode yang sudah jelas dari nama simbol. Panduan lengkap di
  `docs/code-documentation.md`.
- Bahasa UI dan istilah domain Indonesia; identifier teknis Inggris.
- Jangan menambah dependency baru untuk hal yang bisa diselesaikan dependency
  terpasang. Jangan membuat file dokumentasi top-level baru tanpa scope.



### Workflow lintas-agent


- Baca `../../WORKFLOW.md` sebelum memulai perubahan.
- Untuk detail mode/scope dan quality gate, buka `../../PLAYBOOKS.md` bila relevan.
- Berlaku sama di Claude Code dan OpenCode — keduanya membaca file ini dan
  skill di `.claude/skills/`. Jangan menganggap capability tool tersedia tanpa
  memeriksa runtime aktif.
- OpenCode tidak memuat `../../WORKFLOW.md` otomatis; baca sendiri saat memulai.



Ikuti `../../WORKFLOW.md` → Kerja paralel: claim scope sebelum edit, dan pertahankan working tree pihak lain. Dokumentasi mengikuti `../../DOCS-STANDARD.md`; artefak sesi berada di arsip workspace, bukan tracked repository.

## Verifikasi

| Perubahan | Verifikasi minimum |
|---|---|
| Dokumentasi saja | `git diff --check -- <file>` + cek path/command terhadap source |
| Core/use case/policy | `pnpm test:unit -- tests/unit/<area>/<test>.test.ts` |
| Route/auth/cron | unit boundary terkait + test API relevan |
| Repository/schema/integrasi | `pnpm test:setup`, lalu integration test terarah pada `kinara_test` |
| Menara | unit service/repository/contract; `pnpm test:e2e:menara` bila flow UI berubah |
| Upload/mobile/notifikasi | unit security/service + integration; jangan kirim push nyata tanpa opt-in |
| Perubahan luas | `pnpm type-check`, `pnpm lint`, `pnpm test`, `pnpm test:coverage` |

Vitest 3 `environment: node`, `pool: forks`, `singleFork`. Setup `tests/setup.ts`,
global setup `tests/global-setup.ts`, helper `tests/utils/`, mock `next/server`
di-alias ke `tests/mocks/next-server.ts`. `tests/unit/` harus berjalan **tanpa
DB**; `tests/api/` dan `tests/integration/` boleh memakai `kinara_test`;
`tests/e2e/` adalah Playwright dan dikecualikan dari Vitest.

`vitest.config.ts` mendefinisikan threshold global 80% untuk lines, functions,
branches, dan statements, dan CI menjalankan coverage. Target kode baru/berubah
>=80% — tetapi **jangan mengklaim setiap file otomatis ter-gate**: config punya
daftar `exclude`, dan `vitest.unit.config.ts` terpisah. Mulai dari test tersempit
lalu perluas sesuai risiko. Perilaku baru butuh positive **dan** negative path;
operasi atomik menguji rollback/concurrency; integrasi menguji idempotensi dan
failure mode. **Jangan memperbaiki test yang benar untuk menyembunyikan bug
implementasi.**

## Definition of Done

Requirement dan acceptance criteria terpenuhi tanpa scope tambahan · dependency
rule, Route V2, auth/authz, soft delete, transaction, cache, dan kontrak
integrasi yang tersentuh tetap benar · test tersempit yang relevan hijau, dan
perubahan luas juga menjalankan type-check, lint, suite, serta coverage · kode
baru/berubah menargetkan coverage >=80% dengan negative path bermakna, tanpa
klaim gate per-file yang tidak ada · perubahan schema punya migration yang
direview dan `pnpm db:generate` sudah dijalankan · secret tidak masuk diff, dan
upload/cron/mobile/integrasi tetap fail-safe · dokumentasi in-code berbahasa
Indonesia ditambah hanya untuk alasan, constraint, atau kontrak publik, dengan
`docs/architecture.md`/ADR diperbarui bila sumber itu memang berubah ·
`git diff --check` bersih dan diff hanya berisi perubahan yang diminta · tidak
ada command destruktif, commit, atau push kecuali diminta eksplisit.

## Rujukan

Peta lengkap ada di [README.md](README.md). Fakta produk di [PRODUCT.md](PRODUCT.md), visual/token di [DESIGN.md](DESIGN.md); kontrak teknis di [architecture](docs/architecture.md), [API](docs/api.md), [database](docs/database.md), [operasi](docs/operations.md), dan [pengembangan](docs/development.md). Skema tetap `prisma/schema.prisma`, route tetap `src/app/api/`.

Panduan dokumentasi kode: [code-documentation](docs/code-documentation.md). ADR 0001–0003 di `docs/decisions/` immutable; jangan mengubah isinya.

<!-- SKILL-ROUTING:START -->
## Skills

Skill lokal berada di `.claude/skills/`; verifikasi discovery pada harness aktif. Skill metodologi (Superpowers,
`documentation-lookup`, dll.) global — tidak diulang di sini.

| Skill | Kondisi Pemicu (Trigger) |
|---|---|
| `e2e-testing` | Buka sebelum membuat atau memperbarui skenario Playwright di `tests/e2e/` atau konfigurasi CI E2E |
| `prisma-cli` | Buka sebelum menjalankan command migrasi, seeding, db push, atau generate Prisma |
| `prisma-client-api` | Buka sebelum menulis query Prisma apa pun yang menyentuh relasi, `$transaction`, atau tipe hasil — jangan menjawab dari ingatan |
| `shadcn` | Buka sebelum menambah atau memodifikasi komponen UI dari registry shadcn (`components.json`) |
| `tanstack-query` | Buka sebelum membuat/mengubah query hook di `src/presentation/hooks/`, mutasi, invalidasi cache, atau server state |
| `vercel-react-best-practices` | Buka saat mengoptimalkan performa Server/Client Components, re-render, waterfall data fetching, atau bundle size |


<!-- NEXT-AGENTS-MD-START -->[Next.js Docs Index]|root: ./node_modules/next/dist/docs|STOP. What you remember about Next.js is WRONG for this project. Always search docs and read before any task.|If docs missing, run this command first: npx @next/codemod agents-md --output AGENTS.md|01-app:{04-glossary.md}|01-app/01-getting-started:{01-installation.md,02-project-structure.md,03-layouts-and-pages.md,04-linking-and-navigating.md,05-server-and-client-components.md,06-fetching-data.md,07-mutating-data.md,08-caching.md,09-revalidating.md,10-error-handling.md,11-css.md,12-images.md,13-fonts.md,14-metadata-and-og-images.md,15-route-handlers.md,16-proxy.md,17-deploying.md,18-upgrading.md}|01-app/02-guides:{adopting-partial-prefetching.md,ai-agents.md,analytics.md,authentication-with-cache-components.md,authentication.md,backend-for-frontend.md,building.md,caching-without-cache-components.md,cdn-caching.md,ci-build-caching.md,content-security-policy.md,css-in-js.md,custom-server.md,data-security.md,debugging.md,deploying-to-platforms.md,draft-mode.md,environment-variables.md,forms.md,how-revalidation-works.md,incremental-static-regeneration-cache-components.md,incremental-static-regeneration.md,instant-navigation.md,instrumentation.md,interactive-apps.md,internationalization.md,json-ld.md,lazy-loading.md,local-development.md,mcp.md,mdx.md,memory-usage.md,migrating-to-cache-components.md,multi-tenant.md,multi-zones.md,offline-support.md,open-telemetry.md,optimizing-prefetching.md,package-bundling.md,ppr-platform-guide.md,prefetching.md,preserving-ui-state.md,preventing-flash-before-hydration.md,production-checklist.md,progressive-web-apps.md,public-static-pages.md,redirecting.md,rendering-philosophy.md,sass.md,scripts.md,self-hosting.md,server-actions.md,server-and-client-boundary.md,single-page-applications.md,static-exports.md,streaming.md,tailwind-v3-css.md,third-party-libraries.md,videos.md,view-transitions.md}|01-app/02-guides/client-side-data-fetching:{swr.md,tanstack-query.md}|01-app/02-guides/migrating:{app-router-migration.md,from-create-react-app.md,from-vite.md}|01-app/02-guides/testing:{cypress.md,jest.md,playwright.md,vitest.md}|01-app/02-guides/upgrading:{codemods.md,version-14.md,version-15.md,version-16.md}|01-app/03-api-reference:{07-edge.md,08-turbopack.md}|01-app/03-api-reference/01-directives:{use-cache-private.md,use-cache-remote.md,use-cache.md,use-client.md,use-server.md}|01-app/03-api-reference/02-components:{font.md,form.md,image.md,link.md,script.md}|01-app/03-api-reference/03-file-conventions/01-metadata:{app-icons.md,manifest.md,opengraph-image.md,robots.md,sitemap.md}|01-app/03-api-reference/03-file-conventions/02-route-segment-config:{dynamicParams.md,instant.md,maxDuration.md,preferredRegion.md,prefetch.md,runtime.md}|01-app/03-api-reference/03-file-conventions:{default.md,dynamic-routes.md,error.md,forbidden.md,instrumentation-client.md,instrumentation.md,intercepting-routes.md,layout.md,loading.md,mdx-components.md,middleware.md,not-found.md,page.md,parallel-routes.md,proxy.md,public-folder.md,route-groups.md,route.md,src-folder.md,template.md,unauthorized.md}|01-app/03-api-reference/04-functions:{after.md,cacheLife.md,cacheTag.md,catchError.md,connection.md,cookies.md,draft-mode.md,fetch.md,forbidden.md,generate-image-metadata.md,generate-metadata.md,generate-sitemaps.md,generate-static-params.md,generate-viewport.md,headers.md,image-response.md,io.md,next-request.md,next-response.md,next-root-params.md,not-found.md,permanentRedirect.md,redirect.md,refresh.md,revalidatePath.md,revalidateTag.md,unauthorized.md,unstable_cache.md,unstable_noStore.md,unstable_rethrow.md,updateTag.md,use-link-status.md,use-offline.md,use-params.md,use-pathname.md,use-report-web-vitals.md,use-router.md,use-search-params.md,use-selected-layout-segment.md,use-selected-layout-segments.md,userAgent.md}|01-app/03-api-reference/05-config/01-next-config-js:{adapterPath.md,allowedDevOrigins.md,appDir.md,assetPrefix.md,authInterrupts.md,basePath.md,cacheComponents.md,cacheHandlers.md,cacheLife.md,cacheMaxMemorySize.md,compress.md,crossOrigin.md,cssChunking.md,deploymentId.md,devIndicators.md,distDir.md,env.md,expireTime.md,exportPathMap.md,generateBuildId.md,generateEtags.md,headers.md,htmlLimitedBots.md,httpAgentOptions.md,images.md,incrementalCacheHandlerPath.md,inlineCss.md,instrumentationClientInject.md,logging.md,mdxRs.md,onDemandEntries.md,optimizePackageImports.md,output.md,outputHashSalt.md,pageExtensions.md,partialPrefetching.md,poweredByHeader.md,prefetchInlining.md,productionBrowserSourceMaps.md,proxyClientMaxBodySize.md,reactCompiler.md,reactMaxHeadersLength.md,reactStrictMode.md,redirects.md,rewrites.md,sassOptions.md,serverActions.md,serverComponentsHmrCache.md,serverExternalPackages.md,staleTimes.md,staticGeneration.md,supportsImmutableAssets.md,taint.md,trailingSlash.md,transpilePackages.md,turbopack.md,turbopackChunking.md,turbopackFileSystemCache.md,turbopackIgnoreIssue.md,turbopackLocalPostcssConfig.md,turbopackMemoryEviction.md,turbopackRustReactCompiler.md,typedRoutes.md,typescript.md,urlImports.md,useLightningcss.md,useOffline.md,useTypeScriptCli.md,webVitalsAttribution.md,webpack.md}|01-app/03-api-reference/05-config:{02-typescript.md,03-eslint.md}|01-app/03-api-reference/06-cli:{create-next-app.md,next.md}|01-app/03-api-reference/07-adapters:{01-configuration.md,02-creating-an-adapter.md,03-api-reference.md,04-testing-adapters.md,05-routing-with-next-routing.md,06-implementing-ppr-in-an-adapter.md,07-runtime-integration.md,08-invoking-entrypoints.md,09-output-types.md,10-routing-information.md,11-use-cases.md,12-immutable-static-assets.md}|02-pages/01-getting-started:{01-installation.md,02-project-structure.md,04-images.md,05-fonts.md,06-css.md,11-deploying.md}|02-pages/02-guides:{analytics.md,authentication.md,babel.md,ci-build-caching.md,content-security-policy.md,css-in-js.md,custom-server.md,debugging.md,draft-mode.md,environment-variables.md,forms.md,incremental-static-regeneration.md,instrumentation.md,internationalization.md,lazy-loading.md,mdx.md,multi-zones.md,open-telemetry.md,package-bundling.md,post-css.md,preview-mode.md,production-checklist.md,redirecting.md,sass.md,scripts.md,self-hosting.md,static-exports.md,tailwind-v3-css.md,third-party-libraries.md}|02-pages/02-guides/migrating:{app-router-migration.md,from-create-react-app.md,from-vite.md}|02-pages/02-guides/testing:{cypress.md,jest.md,playwright.md,vitest.md}|02-pages/02-guides/upgrading:{codemods.md,version-10.md,version-11.md,version-12.md,version-13.md,version-14.md,version-9.md}|02-pages/03-building-your-application/01-routing:{01-pages-and-layouts.md,02-dynamic-routes.md,03-linking-and-navigating.md,05-custom-app.md,06-custom-document.md,07-api-routes.md,08-custom-error.md}|02-pages/03-building-your-application/02-rendering:{01-server-side-rendering.md,02-static-site-generation.md,04-automatic-static-optimization.md,05-client-side-rendering.md}|02-pages/03-building-your-application/03-data-fetching:{01-get-static-props.md,02-get-static-paths.md,03-get-server-side-props.md,05-client-side.md}|02-pages/03-building-your-application/06-configuring:{12-error-handling.md}|02-pages/04-api-reference:{06-edge.md,08-turbopack.md}|02-pages/04-api-reference/01-components:{font.md,form.md,head.md,image-legacy.md,image.md,link.md,script.md}|02-pages/04-api-reference/02-file-conventions:{instrumentation.md,proxy.md,public-folder.md,src-folder.md}|02-pages/04-api-reference/03-functions:{catchError.md,get-initial-props.md,get-server-side-props.md,get-static-paths.md,get-static-props.md,next-request.md,next-response.md,use-params.md,use-report-web-vitals.md,use-router.md,use-search-params.md,userAgent.md}|02-pages/04-api-reference/04-config/01-next-config-js:{adapterPath.md,allowedDevOrigins.md,assetPrefix.md,basePath.md,bundlePagesRouterDependencies.md,compress.md,crossOrigin.md,deploymentId.md,devIndicators.md,distDir.md,env.md,exportPathMap.md,generateBuildId.md,generateEtags.md,headers.md,httpAgentOptions.md,images.md,logging.md,onDemandEntries.md,optimizePackageImports.md,output.md,pageExtensions.md,poweredByHeader.md,productionBrowserSourceMaps.md,proxyClientMaxBodySize.md,reactStrictMode.md,redirects.md,rewrites.md,serverExternalPackages.md,trailingSlash.md,transpilePackages.md,turbopack.md,turbopackChunking.md,typescript.md,urlImports.md,useLightningcss.md,useTypeScriptCli.md,webVitalsAttribution.md,webpack.md}|02-pages/04-api-reference/04-config:{01-typescript.md,02-eslint.md}|02-pages/04-api-reference/05-cli:{create-next-app.md,next.md}|02-pages/04-api-reference/06-adapters:{01-configuration.md,02-creating-an-adapter.md,03-api-reference.md,04-testing-adapters.md,05-routing-with-next-routing.md,06-runtime-integration.md,07-invoking-entrypoints.md,08-output-types.md,09-routing-information.md,10-use-cases.md}|03-architecture:{accessibility.md,fast-refresh.md,nextjs-compiler.md,supported-browsers.md}|04-community:{01-contribution-guide.md,02-rspack.md}<!-- NEXT-AGENTS-MD-END -->


Routing ini **MANUAL** mengikuti isi `.claude/skills/`; skill-sync workspace hanya untuk target global. Impeccable tersedia sebagai skill global, tidak diklaim sebagai skill lokal. Gunakan global impeccable sebelum perubahan visual; authority tetap PRODUCT dan DESIGN root.

<!-- SKILL-ROUTING:END -->
