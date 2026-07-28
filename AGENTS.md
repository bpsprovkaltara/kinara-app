# AGENTS.md — Panduan Mandiri AI Agent untuk Kinara

Panduan operasional mandiri untuk Codex dan AI agent lain yang mengubah repository
**Kinara**, aplikasi manajemen kinerja pegawai BPS. Hierarki utamanya:
Periode Kinerja → IKU → Tim → RK Ketua → Proyek → Kegiatan/RK Anggota →
Aktivitas, ditambah siklus penugasan, laporan bulanan, lampiran, notifikasi,
mobile, Menara, dan KIPAPP.

## Sumber Kebenaran dan Prioritas

Gunakan urutan berikut saat fakta berbeda:

1. Permintaan pengguna dan instruksi scoped yang paling dekat dengan file.
2. Implementasi serta konfigurasi yang dapat dieksekusi: `src/`,
   `prisma/schema.prisma`, `prisma/migrations/`, `package.json`,
   `.github/workflows/ci.yml`, config test, dan `.env.example`.
3. Test yang mengabadikan kontrak di `tests/`.
4. ADR di `docs/decisions/`.
5. Panduan manusia: `GUIDE.md`, `docs/development.md`, `docs/api.md`, dan
   `docs/architecture.md`.

`docs/architecture.md` adalah path kanonis untuk narasi arsitektur. Dokumen
naratif tersebut masih memiliki bagian stale (misalnya diagram yang menyebut
Redis belum aktif), sedangkan source saat ini sudah memakai `cacheAside()`.
Jika ada konflik, implementasi/config/test menang dan dokumen terkait perlu
diperbarui dalam scope yang disetujui.

## Cara Kerja Wajib

- Nyatakan asumsi material sebelum implementasi bila permintaan ambigu.
- Untuk task kompleks, tulis rencana dengan verifikasi konkret per langkah.
- Pilih solusi minimum yang memenuhi permintaan penuh.
- Ubah hanya file dan baris yang relevan; jangan refactor, rename, reformat, atau hapus dead code yang tidak diminta.
- Bug fix harus dimulai dari test gagal yang reproducible bila memungkinkan.
- Perubahan validasi harus punya test untuk input tidak valid.
- Jangan mengarang konteks/API. Baca kode, schema, test, dan dokumentasi repo sebelum menyimpulkan.
- Working tree dapat berisi perubahan orang lain. Gunakan working copy sebagai
  dasar; jangan reset, restore, atau mengganti file dari `HEAD`.

## Codex dan Shell

- Prefix setiap command shell dengan `rtk`, termasuk `rtk git ...`,
  `rtk pnpm ...`, dan `rtk rg ...`.
- Cari dengan `rtk rg` atau `rtk rg --files`; edit teks dengan `apply_patch`.
- Inspeksi `rtk git status --short` sebelum bekerja dan review
  `rtk git diff -- <file>` sebelum selesai.
- Jalankan command satu per satu bila resource lingkungan terbatas.
- Jangan memakai command destruktif, menyentuh database development orang lain,
  membuat commit, atau melakukan push tanpa permintaan eksplisit.

## Command Utama

Gunakan **pnpm** secara lokal (`packageManager: pnpm@10.30.0`). CI memakai `npm ci`, jadi jangan hapus `package-lock.json`.

```bash
rtk pnpm dev
rtk pnpm build
rtk pnpm lint
rtk pnpm type-check
rtk pnpm test
rtk pnpm test:unit
rtk pnpm test:coverage
rtk pnpm test:e2e:menara
rtk pnpm db:generate
rtk pnpm db:migrate
rtk pnpm db:migrate:deploy
rtk pnpm db:seed
rtk pnpm push:test
rtk pnpm docs:annotate
```

`docker-compose.yml` hanya untuk produksi/staging. Jangan pakai untuk dev/test.

CI memakai Node 22 dan urutan nyata di `.github/workflows/ci.yml`: Gitleaks,
`npm ci`, `npx prisma generate`, type-check, lint, migrate deploy ke PostgreSQL
`kinara_test`, test, lalu coverage. Karena CI bergantung pada
`package-lock.json`, perubahan dependency harus menjaga `pnpm-lock.yaml` dan
`package-lock.json` konsisten.

## Stack Terverifikasi

- Next.js 15.5 App Router, React 19, TypeScript 5.7 strict.
- PostgreSQL 16 dan Prisma 6.19; generated client berada di
  `src/infrastructure/database/prisma/generated-client/`.
- Redis 7 melalui `ioredis`; cache-aside aktif untuk dashboard, search, dan
  rencana kinerja ketika `REDIS_URL` tersedia.
- NextAuth v5 Credentials/JWT untuk web serta bearer JWT HS256 untuk mobile.
- TanStack React Query v5, React Hook Form, Zod 3, Tailwind CSS 3, shadcn/ui.
- Firebase Admin/FCM untuk push; Vitest 3 dan Playwright 1.61 untuk test.

## Arsitektur

Kinara memakai Clean Architecture. Dependency mengalir ke dalam:

```text
App -> Interface Adapters/Application -> Core
```

Struktur utama:

```text
src/core/                 Domain: entities, repository interface, use case, errors
src/application/          Composition root, policies, services
src/interface-adapters/   HTTP response/error/session/cron adapter
src/infrastructure/       Prisma, auth, cache, Menara, notifications, uploads
src/app/                  Next.js App Router dan API routes
src/presentation/         Components, hooks, providers
src/shared/               Validations, utils, constants, config
src/shared-kernel/        Result helpers
```

Aturan penting:

- `src/core/` tidak boleh import Next.js, Prisma, atau modul infrastructure.
- Use case mengembalikan `Promise<Result<T, AppError>>`; kegagalan terduga jangan di-throw dari core.
- Entity immutable: method seperti `update()` / `softDelete()` mengembalikan instance baru.
- Repository interface ada di `src/core/repositories/`; implementasi Prisma di `src/infrastructure/database/repositories/`.
- Selalu import Prisma singleton dari `src/infrastructure/database/prisma/client.ts`; jangan `new PrismaClient()` di luar `prisma/` dan `scripts/`.
- Query model yang mendukung soft delete harus memfilter `deletedAt: null`.
- Operasi multi-langkah yang harus atomik memakai `prisma.$transaction()` di
  repository/service database, bukan di route. Jangan menahan transaksi ketika
  memanggil jaringan eksternal.
- Dependency wiring dilakukan di `src/application/composition/`; route tidak
  boleh menginstansiasi adapter/repository sendiri.

## Route V2 dan Alur Request

Endpoint baru atau refactor endpoint harus mengikuti urutan:

1. Bungkus boundary dengan `withErrorMapping()`; pakai `withApiTelemetry()` hanya
   pada route yang memang memakai pola telemetry tersebut.
2. Auth check melalui `auth()` untuk cookie web atau bearer mobile, atau
   `isValidCronSecret()` untuk `/api/v1/cron/*`.
3. Parse body/query secara aman dan validasi dengan Zod dari
   `src/shared/validations/`.
4. Otorisasi via policy di `src/application/policies/`.
5. Resolve use case dari `src/application/composition/<domain>.ts`.
6. Jalankan `unwrap(await useCase.execute(...))`.
7. Setelah write sukses, invalidasi cache terkait.
8. Balas via `ok()`, `created()`, atau `noContent()`.

Route V2 adalah boundary tipis: HTTP → auth → validasi → policy → composition
root/use case → response mapper. Jangan menulis try/catch manual berulang,
menginstansiasi repository langsung di route, menaruh bisnis di route, atau
menaruh otorisasi di `src/shared/`. Pertahankan response sukses
`{ "success": true, "data": ... }`. Error memakai
`{ "error", "code", "details"? }`; pemetaan umum adalah validasi 400,
otorisasi 403, not found 404, conflict 409, dan error internal 500.

```text
Browser/mobile
  -> Next.js middleware (gate kasar)
  -> src/app/api/v1/**/route.ts (boundary otoritatif)
  -> src/application/composition + policies
  -> src/core/use-cases + repository ports
  -> src/infrastructure adapters
  -> PostgreSQL / Redis / Menara / FCM / filesystem upload
```

## Frontend

- Halaman dashboard berada di `src/app/(dashboard)/` dan butuh session.
- Server state harus lewat React Query hook di `src/presentation/hooks/`.
- Jangan `fetch` langsung dari komponen halaman bila sudah ada pola hook/api-client.
- Form harus memakai React Hook Form + resolver Zod dari `src/shared/validations/`.
- Ikuti komponen shadcn/ui dan komponen shared yang sudah ada sebelum membuat pola UI baru.
- Bahasa UI dan istilah domain: Indonesia. Identifier teknis: Inggris.

## Auth, Otorisasi, dan Cron

- `auth()` di `src/infrastructure/auth/auth.ts` adalah facade bersama. Ia menerima
  cookie NextAuth atau `Authorization: Bearer ...`; bearer diprioritaskan, dan
  bearer invalid tidak boleh fallback ke cookie.
- `POST /api/v1/auth/login` menghasilkan bearer mobile; `/api/v1/auth/me`
  membaca profil Pegawai terbaru. Login rate limit dan pesan kegagalan generik
  harus dipertahankan.
- Role hidup di `Pegawai.role` (`OrganizationRole`), bukan model organisasi
  terpisah. Session/middleware bukan pengganti policy resource per request.
- Middleware mengecualikan `/api/v1/cron/*`; setiap handler cron wajib memeriksa
  `x-cron-secret` melalui `isValidCronSecret()`. Secret unset, header kosong,
  atau mismatch harus selalu 401/fail-closed.
- Jangan mengandalkan penyembunyian UI sebagai otorisasi. Jangan commit secret;
  secret backend tidak boleh memakai prefix `NEXT_PUBLIC_`; password wajib
  di-hash bcrypt.

## Integrasi, Cache, dan Notifikasi

### Redis

Redis bukan sekadar container. `cacheAside()` dan versioned invalidation aktif
di dashboard metrics, search, dan rencana kinerja. Tanpa `REDIS_URL` atau saat
Redis gagal, request harus tetap berjalan dengan status `BYPASS`; cache tidak
boleh menjatuhkan API. Mutation domain terkait harus menginvalidasi cache
setelah commit sukses.

### Menara

- Client Menara hanya membaca snapshot/perubahan dari upstream; jangan menambah
  write-back tanpa keputusan arsitektur eksplisit.
- Sinkronisasi manual/cron memakai lease dan fencing. HTTP upstream berada di
  luar transaksi; repository menerapkan write atomik per tahap.
- `MENARA_READ_ONLY` aktif hanya untuk literal `"true"`. Dalam mode ini create
  dan delete Pegawai lokal ditolak; update Pegawai hanya boleh field lokal
  `role` dan `atasanId`.
- Snapshot live memerlukan konfirmasi eksplisit; incremental membutuhkan cursor.
  Pertahankan unit mapping dan rekonsiliasi deaktivasi.

### KIPAPP

Endpoint KIPAPP memvalidasi payload, menyimpan raw payload/batch, menghitung hash
untuk deduplikasi payload sukses, mendukung scope `tim_matriks` dan `proyek`,
serta reprocess. Pertahankan ID eksternal, counter
`inserted/updated/skipped/failed`, status `OK/PARTIAL/ERROR`, filter soft-delete,
dan invalidasi planning cache. Pipeline saat ini dapat menghasilkan `PARTIAL`;
jangan diam-diam mengubahnya menjadi all-or-nothing.

### Web dan Mobile Notification

- Notifikasi web disimpan di PostgreSQL dan diakses melalui
  `/api/v1/notifications`.
- Mobile mendaftarkan/menghapus token Android melalui `/api/v1/device-tokens`.
- Bila `FIREBASE_SERVICE_ACCOUNT` tersedia, assignment, release siklus, dan
  deadline dikirim via FCM; jika tidak, `NullPushNotificationSender` menjadi
  fallback aman.
- Pertahankan batching maksimal 500 token, cleanup token permanen invalid,
  ledger/idempotensi deadline, dan cron deadline yang fail-closed.

## Upload Security

- Upload hanya melalui `POST /api/v1/upload`; download hanya melalui
  `/api/v1/uploads/[...path]`.
- Jangan percaya nama, extension, atau MIME dari client. Terapkan allowlist dan
  maksimum 10 MiB dari `src/shared/constants/upload.constants.ts`, lalu
  verifikasi signature melalui `detectUploadType()`.
- Simpan dengan nama opaque pada staged path yang terikat `pegawaiId`, enforce
  `UPLOAD_QUOTA_BYTES`, containment path, ownership/policy resource, dan claim
  satu kali. Cleanup orphan berjalan via cron ber-secret.
- Response file wajib tetap `nosniff`, `private, no-store`; jangan expose
  filesystem atau menerima traversal path.

## Database

- PostgreSQL 16 + Prisma 6.19; client digenerate ke
  `src/infrastructure/database/prisma/generated-client/`.
- Jalankan `rtk pnpm db:generate` setelah mengubah `prisma/schema.prisma`.
- Perubahan schema harus disertai migration; review SQL migration, terutama
  index dan backfill.
- Integration test wajib memakai database bernama persis `kinara_test` melalui
  `.env.test`/`DATABASE_URL`, bukan database development.
- Soft delete adalah invariant untuk model yang memiliki `deletedAt`. Keunikan
  record aktif dijaga partial unique indexes `WHERE deleted_at IS NULL` pada
  migration `20260718120000_soft_delete_partial_uniques`; jangan mengembalikan
  pola `@@unique([... , deletedAt])` karena semantik `NULL` PostgreSQL.
- Operasi atomik seperti release siklus, membership, dan bulk delegation harus
  menjaga transaction boundary serta rollback behavior.
- Jangan menjalankan `rtk pnpm db:reset`, `rtk pnpm exec prisma migrate reset`,
  `rtk pnpm db:push`, atau
  query mutasi ke database yang belum diverifikasi tanpa konfirmasi eksplisit.

## Test Matrix

| Perubahan | Verifikasi minimum yang relevan |
| --- | --- |
| Dokumentasi saja | `rtk git diff --check -- <file>` + cek path/command dengan `rtk rg` |
| Core/use case/policy | `rtk pnpm test:unit -- tests/unit/<area>/<test>.test.ts` |
| Route/auth/cron | unit boundary terkait + test API yang relevan |
| Repository/schema/integrasi | `rtk pnpm test:setup`, lalu integration test terarah pada `kinara_test` |
| Menara | unit service/repository/contract; `rtk pnpm test:e2e:menara` bila flow UI berubah |
| Upload/mobile/notifikasi | unit security/service + integration; jangan kirim push nyata tanpa opt-in |
| Perubahan luas | `rtk pnpm type-check`, `rtk pnpm lint`, `rtk pnpm test`, `rtk pnpm test:coverage` |

`vitest.config.ts` mendefinisikan threshold global 80% untuk lines, functions,
branches, dan statements, dan CI menjalankan coverage. Target untuk kode
baru/berubah adalah **≥80%**, tetapi jangan mengklaim setiap file otomatis
ter-gate: ada exclusion coverage dan unit config terpisah. Pastikan perilaku
yang berubah benar-benar dites, termasuk negative path, authz, rollback, dan
idempotensi.

Unit test di `tests/unit/` harus berjalan tanpa DB. Integration test boleh
memakai PostgreSQL `kinara_test`. `tests/e2e/` adalah Playwright dan dikecualikan
dari Vitest. Mulai dari test paling sempit, lalu perluas sesuai risiko.

## Dokumentasi Kode

Setiap perubahan di `src/` harus menyertakan dokumentasi in-code secukupnya:

- Komentar singkat untuk workaround, constraint framework, atau alasan urutan operasi.
- JSDoc untuk export publik seperti hook, util, fungsi infra, dan API penting.
- Blok panjang untuk use case, auth, dan route dengan aturan bisnis/otorisasi.

Bahasa komentar harus **Indonesia**. Identifier tetap **Inggris**. Jangan mengomentari kode yang sudah jelas dari nama simbol.

## Rujukan Cepat

| Topik | File |
|-------|------|
| Setup dan testing | `GUIDE.md` |
| Arsitektur naratif | `docs/architecture.md` |
| API | `docs/api.md` |
| ADR | `docs/decisions/` |
| Dokumentasi kode | `docs/CODE_DOCUMENTATION.md` |
| Rule dokumentasi Cursor | `.cursor/rules/code-documentation.mdc` |
| Deployment | `docs/deployment.md`, `docs/deployment-coolify.md` |

## Graphify

Project ini memiliki knowledge graph Graphify di `graphify-out/`. Graph membantu
navigasi, tetapi snapshot graph dapat tertinggal dari working copy; source tetap
menang.

Aturan:

- Sebelum menjawab pertanyaan arsitektur atau codebase, baca `graphify-out/GRAPH_REPORT.md` untuk god nodes dan struktur komunitas.
- Jika `graphify-out/wiki/index.md` tersedia, gunakan wiki itu untuk navigasi sebelum membaca file mentah.
- Setelah mengubah **file kode** (bukan dokumentasi saja) dalam sesi ini, jalankan:

```bash
rtk python3 -c "from graphify.watch import _rebuild_code; from pathlib import Path; _rebuild_code(Path('.'))"
```

## Definition of Done

Sebelum menyerahkan perubahan:

1. Requirement dan acceptance criteria terpenuhi tanpa scope tambahan.
2. Dependency rule, Route V2, auth/authz, soft delete, transaction, cache, dan
   kontrak integrasi yang tersentuh tetap benar.
3. Test paling sempit yang relevan hijau; perubahan luas juga menjalankan
   type-check, lint, suite, dan coverage.
4. Kode baru/berubah menargetkan coverage ≥80% dengan negative path yang
   bermakna, tanpa klaim gate per-file yang tidak ada.
5. Perubahan schema memiliki migration yang direview dan generated client baru.
6. Secret tidak masuk diff; upload/cron/mobile/integrasi tetap fail-safe.
7. Dokumentasi in-code berbahasa Indonesia ditambah hanya untuk alasan,
   constraint, atau kontrak publik; update `GUIDE.md`/`docs/architecture.md`/ADR
   bila perubahan memang mengubah sumber tersebut.
8. `rtk git diff --check` bersih dan diff hanya berisi perubahan yang diminta.
9. Tidak ada command destruktif, commit, atau push kecuali pengguna memintanya
   secara eksplisit.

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
