# Rencana Migrasi Backend: Next.js API Routes → NestJS

Status: **Rencana Eksekusi (v2)** · Diperbarui: 2026-06-10 · Strategi: **Strangler Fig** (bertahap, tanpa big-bang rewrite) · Menggantikan proposal 2026-06-03

---

## 0. Ringkasan Eksekutif

Clean Architecture yang sudah ada membuat migrasi ini **sedang**, bukan rewrite total. Layer `src/core/**` (entities, use cases, repository interfaces) **framework-agnostic** dan pindah hampir tanpa ubahan — dengan **satu pengecualian** yang harus dibereskan dulu (lihat §1.6 dan Fase 0). Yang ditulis ulang: HTTP boundary (**81 route file / 125 HTTP handler**), auth (NextAuth v5 → Passport JWT), DI wiring (composition root → Nest Module providers), dan integrasi Next-specific (`revalidateTag`, file upload/serving, cron, KIPAPP).

### Metrik aktual (hasil audit codebase 2026-06-10, menggantikan angka proposal lama)

| Metrik | Jumlah | Nasib di NestJS |
|---|---|---|
| `core/entities` | **20** | **Copy as-is** ke `packages/core` |
| `core/use-cases` | **96** (16 domain) | **Copy as-is** (constructor DI sudah cocok) |
| `core/repositories` (interface) | **20** | **Copy as-is** (jadi DI token) |
| Pelanggaran purity di core | **1** (`OpenCyclesForActiveTims` → `notifyTimKetua` yang menerima `PrismaClient`) | **Refactor dulu** → port `INotificationService` (Fase 0) |
| `shared/validations` (Zod) | **20 file, bersih dari tipe Prisma** | Reuse via `nestjs-zod` di `packages/contracts` |
| `app/api/v1/**/route.ts` | **81 file / 125 handler** (GET 42, POST 50, PATCH 16, DELETE 17) | **Tulis ulang** → Controller |
| — pola BARU (composition root + `withErrorMapping` + `ok()`/`created()` + Result) | 14 route | Port 1:1, paling cepat |
| — pola LAMA (`new PrismaXRepository(prisma)` inline, try/catch manual, shape respons campur) | 67 route | Port langsung ke controller Nest **tanpa pre-refactor di Next** (§1.7) |
| Composition root yang sudah ada | 10 domain (aktivitas-lampiran, bahan, iku, jabatan, kategori-pekerjaan, kegiatan, penugasan-target, siklus-penugasan, tim, wilayah) | Jadi providers `@Module` |
| Domain use-case **tanpa** composition root | 6 (aktivitas, pegawai, proyek, rk-anggota, rk-ketua, unit-kerja) | Composition dibuat **langsung sebagai providers Nest** saat domain dimigrasi |
| `infrastructure/auth/**` (NextAuth v5) | 5 file | **Ganti** → Passport JWT + Guard (opsi B1, cookie httpOnly) |
| Helper otorisasi (`has-admin-role`, `unit-scope`, `api-list-scope`, `application/policies/*`, `interface-adapters/http/session`) | beberapa file | **Port hampir tanpa ubahan** — scoping menerima `SessionLike`, policy akses menerima `pegawaiId`, cukup samakan shape `request.user` (§1.4) |
| `interface-adapters/http/**` (map-error, with-error-mapping, api-response, with-api-telemetry) | 4 file | Filter + helper + interceptor (§4) |
| Cron endpoints (`x-cron-secret` + advisory lock Postgres) | 4 route | Tetap HTTP + Guard + port `withCronAdvisoryLock` (§1.8) |
| Tes use-case (`tests/api/*.test.ts`, Prisma test DB nyata) | portable | Ikut `packages/core`, jalan tanpa ubahan |
| Tes integrasi HTTP (`tests/integration/api/*`, mock auth + import route handler) | per domain | **Tulis ulang** → supertest e2e di `apps/api` |

**Estimasi**: 1 dev fokus, **7–9 minggu** untuk parity penuh 81 route / 125 handler (proposal lama "3–5 minggu untuk 68 endpoint" sudah tidak realistis). Bottleneck: auth cutover, 67 route pola lama (shape respons tidak seragam → parity test wajib per-endpoint), dan endpoint read lintas-domain (dashboard/search/rencana-kinerja).

---

## 1. Keputusan Arsitektur

### 1.1 Topologi: Monorepo pnpm workspaces — **TANPA turborepo (untuk saat ini)**

`pnpm-workspace.yaml` sudah ada tapi minimal (hanya `ignoredBuiltDependencies`, belum ada key `packages:`). Keputusan:

- Pakai **plain pnpm workspaces** (`packages: [apps/*, packages/*]`). Dua app + tiga package belum butuh task-graph caching; `pnpm -r --filter` cukup.
- **Turborepo ditunda** — tambahkan nanti hanya jika waktu build/CI mulai sakit. Menambah tool baru di tengah migrasi = risiko tanpa nilai.
- Struktur target: `apps/web` (Next.js), `apps/api` (NestJS), `packages/core` (entities/use-cases/repo-interfaces + `shared-kernel/result` + `siklus-dates`), `packages/contracts` (Zod schemas + DTO bersama web↔api), `packages/infrastructure` (Prisma schema + generated client + repositories + cache primitives — dipakai dua app selama transisi).

### 1.2 Auth: **B1 — Cutover bersih, login ulang sekali, JWT via cookie httpOnly**

NextAuth v5 menulis cookie JWE terenkripsi (`authjs.session-token`, bisa chunked) — tidak kompatibel dengan Passport JWT. Keputusan (dikonfirmasi):

- NestJS menerbitkan JWT sendiri (`@nestjs/jwt`, HS256, secret baru `JWT_SECRET`) berisi payload **sama persis** dengan token NextAuth sekarang: `{ id, email, name, pegawai: { id, nip, namaLengkap, jabatan, role, unitKerja: { id, code, name } } }`.
- **Delivery: cookie httpOnly** (`kinara_token`, `SameSite=Lax`, `Path=/`) yang di-set oleh `POST /api/v1/auth/login` NestJS — **bukan** `Authorization: Bearer`. Alasan: `src/shared/lib/api-client.ts` sudah cookie-implicit (`BASE_URL = "/api/v1"`, tanpa header auth) → **nol perubahan di api-client** selama transisi karena semua traffic lewat rewrite proxy same-origin. Bearer memaksa ubah api-client + simpan token di JS = lebih banyak perubahan frontend + risiko XSS.
- **Transisi dual-cookie, TANPA bridge**: selama strangler berjalan, NextAuth tetap hidup untuk proteksi halaman; cookie Nest hidup berdampingan untuk endpoint yang sudah pindah. Form login memanggil `signIn()` NextAuth **lalu** `apiPost('/auth/login')` Nest dengan kredensial yang sama. Dual-login ini dideploy **sebelum prefix pertama diaktifkan**, dan **semua user diwajibkan login ulang sekali** pada saat itu (umumkan dulu, lakukan saat low-traffic; sesi lama di-expire) — sehingga seluruh sesi aktif memiliki kedua cookie. Tidak ada endpoint token-exchange/bridge (disengaja: komponen throwaway yang menambah permukaan serangan; login ulang sekali dapat diterima untuk aplikasi internal).
- Guard Nest **mereplikasi cek middleware**: `middleware.ts` saat ini memproteksi `/dashboard/*` dan `/api/v1/*` + cleanup stale cookie. `JwtAuthGuard` menolak token tanpa `pegawai`; cek `deletedAt`/`isActive` dilakukan saat login (sama dengan `authorize()`); endpoint sensitif tetap cek role via guard/policy. Matcher `middleware.ts` di web **dikecualikan** untuk prefix yang sudah migrasi (lihat Fase 3) supaya request ke Nest tidak ditolak middleware NextAuth.

### 1.3 Validasi: Zod dipertahankan via `nestjs-zod`

20 file `src/shared/validations` sudah bersih dari tipe Prisma → pindah ke `packages/contracts`, dipakai web (form) dan api (`ZodValidationPipe`). Jangan rewrite ke class-validator. Zod 3.24 — cek kompatibilitas versi `nestjs-zod` saat scaffold.

### 1.4 Shape `request.user` = `SessionLike` — supaya helper scoping port tanpa ubahan

`api-list-scope.ts` (buildProyek/Kegiatan/RKAnggota/RKKetua/Tim/Aktivitas/PegawaiListScope), `unit-scope.ts`, dan `has-admin-role.ts` menerima objek `SessionLike { user?: { pegawai?: { id, role, unitKerja: { id } } } }`. Keputusan: `JwtStrategy.validate()` mengembalikan payload utuh, dan decorator `@CurrentSession()` membungkus `request.user` menjadi `{ user: request.user }` — sehingga **helper scoping dipanggil persis seperti sekarang**. Policy resource yang sekarang berada di `src/application/policies/` menerima `pegawaiId` eksplisit; controller Nest mengambilnya lewat helper setara `requirePegawaiId()` dari boundary HTTP.

### 1.5 Cache: Redis-only invalidation, **dengan audit risiko fetch-tag di frontend**

- `infrastructure/cache/redis.ts` (ioredis singleton, opsional via `REDIS_URL`, graceful null) dan `cache-aside.ts` (versioned namespace, HIT/MISS/BYPASS) **portable** → jadi `CacheModule` Nest.
- `api-cache-invalidation.ts` saat ini melakukan **dua hal**: `bumpCacheVersions` (Redis) **dan** `revalidateTag` (next/cache, tags: `unit-kerja`, `periode-kinerja`, `pegawai`, `tim`). Di Nest, sisi `revalidateTag` **dibuang**; hanya Redis yang dipertahankan.
- **Risiko terdokumentasi**: jika ada server component / fetch di `apps/web` yang mengandalkan tag tersebut untuk revalidasi data dashboard/search/rencana-kinerja, data bisa basi setelah endpoint pindah ke Nest (Nest tidak bisa memanggil `revalidateTag` web). Fase 0 mewajibkan audit `grep -rn "revalidateTag\|unstable_cache\|next: { tags" src/` + penelusuran alur dashboard/search/rencana-kinerja. Mitigasi bila ada page yang bergantung tag: ubah fetch tersebut ke `cache: 'no-store'` + andalkan Redis cache-aside di sisi API (TTL pendek); webhook `POST /api/revalidate` di web yang dipanggil Nest = pilihan terakhir, hindari kalau bisa.

### 1.6 Pelanggaran purity core (satu-satunya): `notifyTimKetua`

`src/core/use-cases/siklus-penugasan/OpenCyclesForActiveTims.ts` mengimpor `notifyTimKetua` dari `src/shared/utils/create-notification.ts` yang menerima parameter `PrismaClient`. Wajib direfactor **sebelum** core dipindah (Fase 0): definisikan port `INotificationService` di `core/services/` (method seperlunya, primitives only), inject via constructor use case, implementasi `PrismaNotificationService` di infrastructure, wiring di `composition/siklus-penugasan.ts`. Setelah ini, `core` 100% bebas next/next-auth/react/zod/@prisma — ditegakkan dengan **purity gate di CI** (grep import terlarang di `packages/core`). Catatan: `@/shared-kernel/result` dan `@/shared/utils/siklus-dates` (pure functions) ikut pindah ke `packages/core`, bukan pelanggaran.

### 1.7 67 route pola lama: **port langsung ke Nest, JANGAN pre-refactor ke pola V2 di Next**

Pre-refactor 67 route ke pola baru di Next = mengerjakan boundary dua kali. Keputusan: tiap domain dimigrasi, controller Nest ditulis langsung dengan pola target (providers ala composition root, throw `AppError`, helper `ok()`/`created()`), dan composition root yang belum ada **dibuat sebagai providers module Nest**, bukan di Next. Konsekuensi: parity test harus menangkap **shape respons aktual route lama** (yang campur-campur), bukan shape ideal — lihat §1.9 dan §5.

### 1.8 Cron: tetap HTTP-triggered + `CronSecretGuard`, `@nestjs/schedule` ditunda

4 route `cron/penugasan/*` (auto-assess, close-cycles, open-cycles, release-scheduled) dipicu scheduler eksternal dengan header `x-cron-secret` (env `CRON_SECRET`), idempoten via `withCronAdvisoryLock` (`pg_try_advisory_xact_lock` dalam `prisma.$transaction`, return 409 bila lock gagal). Keputusan: **pertahankan semantik persis** — `CronController` + `CronSecretGuard` (403 bila secret salah/kosong) + `CronLockService` (port `withCronAdvisoryLock` memakai `PrismaService`, termasuk lock key yang sama dan respons 409 identik). Migrasi ke `@nestjs/schedule` = perubahan operasional (scheduler eksternal harus dimatikan) → ditunda pasca-migrasi sebagai improvement terpisah.

### 1.9 Bentuk respons: **TIDAK pakai global ResponseInterceptor**

Proposal lama menyarankan `ResponseInterceptor` global pembungkus `{success,data,total}`. Itu berbahaya: 67 route lama punya shape campuran (sebagian `{data}`, sebagian raw array, sebagian `{error}` ad-hoc). Keputusan: port `api-response.ts` (`ok()` → `{success:true,data,...meta}` 200, `created()` 201, `noContent()` 204) sebagai **helper biasa yang dipanggil eksplisit per handler**; route lama yang shape-nya beda dipertahankan dulu shape-nya demi parity, lalu dinormalisasi **setelah** cutover (tercatat sebagai backlog). Error tetap lewat `AppExceptionFilter` global — mapping identik `map-error-to-http.ts`: `VALIDATION_ERROR`→400, `AUTHORIZATION_ERROR`→403, `NOT_FOUND`→404, `CONFLICT`→409, default 500, body `{error, code, details?}`.

### 1.10 Upload & file serving: `IStorageService` baru (local disk dulu)

Tidak ada `infrastructure/storage` hari ini — route `upload` menulis filesystem langsung, `uploads/[...path]` menyajikan file dengan auth + mapping MIME. Keputusan: buat `IStorageService` (save/stream/delete/exists) + `LocalDiskStorageService` (env `UPLOAD_DIR`, default path yang sama dengan sekarang agar file lama tetap terbaca), `FileInterceptor` (multer, memoryStorage → StorageService) untuk upload, dan `UploadsController` `@Get('uploads/*path')` dengan `JwtAuthGuard`, mapping MIME identik, dan **proteksi path traversal**. Dijadwalkan di wave aktivitas/bahan karena lampiran adalah konsumen utamanya.

### 1.11 Decimal

`Prisma.Decimal` sudah dikonversi ke `number` di boundary repository (mis. `PrismaIKURepository` → `Number(data.target)`). **Pertahankan pola ini** — tidak ada perubahan; jadikan item checklist review per-repository saat porting.

### 1.12 Topologi produksi pasca-migrasi: same-origin path routing

Untuk menghindari CORS + cookie lintas-origin, target akhir: ingress/reverse-proxy yang merutekan `domain/api/v1/*` → service `apps/api` dan sisanya → `apps/web`. Selama transisi, rewrite Next.js berperan sebagai proxy ini. CORS di Nest hanya diaktifkan untuk kebutuhan dev (web `:3000` → api `:4000` langsung, opsional).

---

## 2. Target Struktur Monorepo

```
pnpm-workspace.yaml                  # packages: [apps/*, packages/*] (+ ignoredBuiltDependencies yg sudah ada)
apps/
  web/                               # Next.js (pindahan root) — frontend + rewrites proxy
  api/                               # NestJS
    src/
      main.ts                        # bootstrap, cookie-parser, global filter/pipe, helmet
      app.module.ts
      prisma/ {prisma.service.ts, prisma.module.ts (@Global)}
      auth/
        auth.module.ts auth.service.ts          # port authorize(): findUnique by email incl. pegawai+unitKerja, cek deletedAt/isActive, bcryptjs verifyPassword
        auth.controller.ts                       # POST /auth/login (set cookie), POST /auth/logout, GET /auth/me
        jwt.strategy.ts                          # baca cookie kinara_token; validate() → payload SessionLike-compatible
        guards/ {jwt-auth.guard.ts, roles.guard.ts, cron-secret.guard.ts}
        decorators/ {current-user.decorator.ts, current-session.decorator.ts, roles.decorator.ts}
        policies/                                # port has-admin-role, unit-scope, api-list-scope (+ src/application/policies)
      common/
        filters/app-exception.filter.ts          # port map-error-to-http (mapping identik)
        interceptors/telemetry.interceptor.ts    # port with-api-telemetry (Server-Timing, X-Cache, log saat API_PROFILE/slow)
        pipes/zod-validation.pipe.ts             # nestjs-zod
        http/api-response.ts                     # port ok()/created()/noContent() — dipanggil eksplisit (§1.9)
      cache/ {cache.module.ts, redis.provider.ts, cache-aside.service.ts, cache-invalidation.service.ts}  # Redis-only
      storage/ {storage.module.ts, storage.interface.ts, local-disk-storage.service.ts}
      cron/ {cron.module.ts, cron.controller.ts, cron-lock.service.ts}
      modules/
        tim/ {tim.module.ts, tim.controller.ts, anggota.controller.ts, bahan.controller.ts}
        iku/ pegawai/ ...                        # 1 module per domain; providers = pindahan/penyusunan composition root
    test/                                        # supertest e2e per domain (pengganti tests/integration/api)
packages/
  core/                              # pindahan src/core + src/shared-kernel/result + src/shared/utils/siklus-dates
    src/ {entities/, repositories/, services/INotificationService.ts, use-cases/, shared-kernel/}
    tests/                           # pindahan tests/api/*.test.ts (use-case level, Prisma test DB)
  contracts/                         # pindahan src/shared/validations (20 file Zod) + DTO bersama
  infrastructure/                    # prisma schema + generated client + repositories + cache primitives
scripts/parity/                      # harness golden-fixture (§5)
```

Catatan: repository Prisma konkret dipakai **dua app** selama transisi → `packages/infrastructure` jadi sumber tunggal; web dan api sama-sama konsumen. Prisma singleton `globalThis` diganti `PrismaService` di api; web tetap pakai singleton sampai `app/api` dihapus.

---

## 3. Fase Migrasi (granularitas hari, dengan exit gate & rollback per fase)

Prinsip: NestJS jalan paralel di `:4000`. Next.js `rewrites` (mode **`beforeFiles`**, wajib — karena `afterFiles` kalah prioritas dari route handler `app/api` yang masih ada) mem-proxy `/api/v1/<prefix>/*` ke Nest per-domain, dikendalikan env. **Rollback semua fase domain = hapus prefix dari env `MIGRATED_API_PREFIXES` + redeploy web** — tanpa perubahan kode, tanpa rollback DB (kedua stack memakai database & schema Prisma yang sama). Selama transisi, Nest menambah header `x-served-by: api` agar mudah memverifikasi traffic benar-benar pindah.

### FASE 0 — Hardening pra-migrasi (di repo saat ini) — 3 hari

- **H1**: Refactor pelanggaran core: buat `core/services/INotificationService.ts`, ubah `OpenCyclesForActiveTims` menerima port via constructor, implementasi `PrismaNotificationService` (membungkus logika `notifyTimKetua`), update `composition/siklus-penugasan.ts`. Jalankan `tests/api` terkait siklus-penugasan.
- **H1**: Tambah **purity gate** script (grep import `next|next-auth|react|zod|@prisma/client` di `src/core`) → masuk CI.
- **H2**: Audit fetch-tag frontend (§1.5): `grep -rn "revalidateTag\|unstable_cache\|next: { tags"` + telusuri alur dashboard/search/rencana-kinerja; tulis temuan + mitigasi di docs.
- **H2–H3**: Bangun **parity harness** (§5): script capture/replay + manifest request + seed DB deterministik. Validasi dengan 2–3 endpoint `tim`.
- **Exit gate**: core purity gate hijau; `tests/api` hijau; parity harness menghasilkan golden fixture yang stabil (2× capture identik).
- **Rollback**: revert commit refactor (perubahan kecil, terisolasi).

### FASE 1 — Restrukturisasi monorepo — 3–4 hari

- **H1**: `pnpm-workspace.yaml` + `packages:`; buat `packages/core`, `packages/contracts`, `packages/infrastructure`; pindahkan `src/core`, `src/shared-kernel/result`, `src/shared/utils/siklus-dates`, `src/shared/validations`, prisma + repositories + cache. Update path alias (`@kinara/core`, `@kinara/contracts`, `@kinara/infrastructure`) di tsconfig web.
- **H2**: Pindahkan Next.js ke `apps/web` (package.json, next.config, env, Dockerfile/CI path). Pindahkan `tests/api` → `packages/core/tests`.
- **H3–H4**: Perbaiki build web end-to-end; update CI (install root, `pnpm -r typecheck/lint/test`); smoke test aplikasi lengkap (login, dashboard, CRUD tim).
- **Exit gate**: `pnpm -r build` hijau; web berjalan identik (smoke manual + `tests/api` + tes integrasi lama hijau); tidak ada perubahan perilaku.
- **Rollback**: fase ini murni penataan — rollback = revert branch (kerjakan di branch terpisah, merge sekali jadi).

### FASE 2 — Scaffold `apps/api` + fondasi + auth — 5 hari

- **H1**: Scaffold NestJS; `PrismaService` (OnModuleInit/Destroy); `AppExceptionFilter` (mapping identik §1.9); `ZodValidationPipe` (nestjs-zod); helper `api-response`; `TelemetryInterceptor` global (port `with-api-telemetry`: header `Server-Timing`, `X-Cache`, log saat `API_PROFILE=true` atau lambat).
- **H2**: `CacheModule` (redis provider + cache-aside + invalidation Redis-only: `invalidateDashboardAndSearch`, `invalidatePlanningViews`, `invalidateReferenceData` minus `revalidateTag`).
- **H3–H4**: Auth B1 (§1.2): `AuthService.validateUser` (port `authorize()`), `POST /auth/login` set cookie httpOnly, `POST /auth/logout`, `GET /auth/me`, `JwtStrategy` (cookie extractor), `JwtAuthGuard`, `RolesGuard` + `@Roles('PPK','ADMIN_HR')` (port `hasAdminRole`), port `unit-scope`/`api-list-scope` ke `auth/policies` dengan shape `SessionLike`, lalu port policy resource dari `src/application/policies/` dengan `pegawaiId` eksplisit (§1.4).
- **H5**: e2e supertest: login sukses/gagal, guard 401/403, `GET /auth/me` shape = shape sesi NextAuth saat ini.
- **Exit gate**: login via curl → cookie ter-set → endpoint dummy terproteksi 200/401/403 benar; payload `auth/me` field-by-field sama dengan `session.user` NextAuth.
- **Rollback**: `apps/api` belum menerima traffic produksi — tidak perlu rollback.

### FASE 3 — Mekanik rewrite + dual-login + pilot `tim` — 4 hari

- **H1**: `next.config` rewrites env-driven:

  ```js
  async rewrites() {
    const prefixes = (process.env.MIGRATED_API_PREFIXES ?? '').split(',').filter(Boolean);
    return { beforeFiles: prefixes.flatMap((p) => [
      { source: `/api/v1/${p}`, destination: `${process.env.API_ORIGIN}/api/v1/${p}` },
      { source: `/api/v1/${p}/:path*`, destination: `${process.env.API_ORIGIN}/api/v1/${p}/:path*` },
    ]) };
  }
  ```

  Update matcher `middleware.ts`: jangan blokir prefix yang sudah migrasi (auth diambil alih guard Nest). Catatan: rewrite meneruskan cookie & `Set-Cookie` dua arah, mendukung multipart & streaming.
- **H1**: Deploy **dual-login** (form login panggil `signIn()` NextAuth + `apiPost('/auth/login')` Nest; logout hapus kedua cookie) dan jalankan **login ulang sekali**: umumkan ke user, expire sesi lama saat low-traffic, sehingga semua sesi aktif punya kedua cookie sebelum prefix pertama aktif.
- **H2–H3**: **Pilot `tim`** (composition root terbaik): `TimModule` providers = port `composition/tim.ts` (factory provider per use case), `TimController` + nested `anggota`/`bahan`. Tulis e2e supertest.
- **H4**: Capture golden fixtures `tim` dari stack lama → aktifkan `MIGRATED_API_PREFIXES=tim` di staging → replay parity → bandingkan. **Bakukan template controller/module/e2e** untuk semua wave.
- **Exit gate**: parity suite `tim` 100% (status + body ternormalisasi identik); UI tim berfungsi di staging dengan rewrite aktif; latensi p95 tidak memburuk >20%.
- **Rollback**: hapus `tim` dari `MIGRATED_API_PREFIXES` + redeploy web (route Next lama masih utuh).

### FASE 4–8 — Migrasi domain per wave — ±4 minggu (tabel §6)

Ritme per domain (berlaku untuk semua wave):

1. Capture golden fixtures dari stack lama.
2. Buat module + controller (+ composition providers bila domain belum punya composition root).
3. Ganti pemanggil invalidasi cache ke `CacheInvalidationService`.
4. Tulis e2e supertest (pengganti `tests/integration/api/<domain>`).
5. Aktifkan prefix di staging → parity replay.
6. Aktifkan di produksi.
7. Monitor 2–3 hari sebelum domain berikutnya yang berisiko.

- **Exit gate per wave**: parity 100% untuk semua handler di wave; e2e hijau; error-rate tidak naik di telemetry/log 48 jam pasca-aktivasi.
- **Rollback per wave**: cabut prefix dari env. Khusus **cron**: rollback = kembalikan URL scheduler eksternal ke web (atau cabut prefix `cron`); advisory lock Postgres yang sama menjamin tidak ada double-run bahkan bila dua stack sempat aktif bersamaan.

### FASE 9 — Cutover frontend — 3 hari

- **H1**: Pastikan 100% prefix `/api/v1` sudah ke Nest. Ubah sumber sesi frontend: ganti `useSession`/`SessionProvider` NextAuth (23 file: session-provider, sidebar, mobile-sidebar, app-shell, 6 komponen dashboard, dashboard-sections, panel bahan kegiatan/proyek/tim, task-penugasan-panel, use-anggota-tim, 6 pages) → context auth baru berbasis `GET /api/v1/auth/me` (shape identik → perubahan komponen minimal, mayoritas hanya ganti import hook).
- **H2**: `middleware.ts` versi ringan: proteksi halaman `/dashboard/*` cukup verifikasi cookie `kinara_token` (JWT HS256 dengan `jose` + `JWT_SECRET`) — tanpa NextAuth.
- **H3**: Hapus dual-login dari form (tinggal login Nest); regression e2e login/logout/refresh; uji stale-cookie NextAuth lama (termasuk chunked) ter-cleanup.
- **Exit gate**: tidak ada kode runtime yang mengimpor `next-auth`; semua flow auth hijau di staging+prod.
- **Rollback**: branch terpisah; revert deploy web mengembalikan NextAuth (cookie NextAuth user masih valid selama `AUTH_SECRET` belum dihapus — **jangan hapus env ini sampai Fase 10**).

### FASE 10 — Cleanup & hardening — 3 hari

- Hapus `apps/web/src/app/api/v1/**`, `infrastructure/auth` NextAuth, dependency `next-auth`; hapus sisi `revalidateTag` dari kode cache web; hapus rewrites (pindahkan path routing ke ingress, §1.12) **atau** pertahankan rewrites sebagai proxy permanen (keputusan ops).
- Pensiunkan parity harness dari CI wajib (arsipkan); normalisasi shape respons 67 route lama ke `{success,data}` (backlog terjadwal, breaking change terkontrol bersama frontend).
- `@nestjs/swagger` auto-doc; update `docs/ARCHITECTURE.md`, `CLAUDE.md`, `GUIDE.md`.
- **Exit gate**: DoD (§8) tercentang penuh.

---

## 4. Pemetaan Pola (lama → baru) — referensi koding

| Next.js (sekarang) | NestJS (target) |
|---|---|
| `export async function GET(req)` | `@Get() find(@Query() q)` |
| `const session = await auth()` + 401 manual | `@UseGuards(JwtAuthGuard)` + `@CurrentSession() session` (shape `SessionLike`, §1.4) |
| `if (!hasAdminRole(session)) 403` | `@UseGuards(RolesGuard)` `@Roles('PPK','ADMIN_HR')` (helper sama, port ke policies) |
| `buildXListScope(session)` → Prisma where | **Dipakai apa adanya** — terima `SessionLike` dari decorator |
| `Schema.safeParse(...)` + throw `ValidationError` | `@Body(new ZodValidationPipe(Schema))` (schema dari `packages/contracts`) |
| `resolveXUseCase()` (composition root) | factory provider di `@Module`, inject via constructor |
| Route lama: `new PrismaXRepository(prisma)` inline + try/catch | Controller pola target; composition dibuat sebagai providers Nest (§1.7) |
| `withErrorMapping(async () => ...)` | dihapus — global `AppExceptionFilter` menangkap throw `AppError` |
| `ok(data,{total})` / `created()` / `noContent()` | helper sama, dipanggil eksplisit per handler — **bukan** interceptor global (§1.9) |
| `with-api-telemetry` HOF | `TelemetryInterceptor` global (Server-Timing, X-Cache, API_PROFILE) |
| `revalidateTag(tag)` + `bumpCacheVersions` | `CacheInvalidationService` Redis-only (§1.5) |
| `x-cron-secret` cek manual + `withCronAdvisoryLock(prisma, key, cb)` | `CronSecretGuard` + `CronLockService.run(key, cb)` (pg_try_advisory_xact_lock dalam `$transaction`, 409 bila gagal — identik) |
| `request.formData()` upload | `@UseInterceptors(FileInterceptor('file'))` + `IStorageService` |
| `uploads/[...path]` serving + MIME map | `UploadsController @Get('*path')` + guard + stream + anti path-traversal |
| `prisma` singleton `globalThis` | `constructor(private prisma: PrismaService)` |
| `Prisma.Decimal` → `Number(...)` di repository | tidak berubah — checklist review per repo (§1.11) |

**Catatan portabilitas use-case**: `result.ok`/`result.value`/`result.error` (`shared-kernel/Result`) ikut pindah ke `packages/core` tanpa ubahan. Controller hanya `if (!result.ok) throw result.error`.

---

## 5. Playbook Parity Testing (golden fixtures)

Tujuan: bukti objektif bahwa respons Nest **identik** dengan respons Next per endpoint, termasuk shape "jelek" milik 67 route lama.

1. **Seed deterministik**: script seed test-DB dengan ID/timestamp tetap (reuse helper `tests/integration` yang sudah membuat row nyata). Satu DB snapshot dipakai kedua stack.
2. **Manifest request** (`scripts/parity/manifests/<domain>.json`): daftar kasus per handler — method, path, query, body, **persona** (PPK, ADMIN_HR, ATASAN/KETUA, PEGAWAI, anonim), expected-status kasar. Minimal: happy path + ≥1 kasus 4xx per handler → target ≥2×125 kasus total, dibangun bertahap per wave.
3. **Capture (stack lama)**: `scripts/parity/capture.ts` login per persona ke Next (POST credentials NextAuth → simpan cookie), replay manifest ke `:3000`, simpan `{status, contentType, body}` ternormalisasi ke `tests/parity/__golden__/<domain>/<case>.json`. Normalisasi: sort object keys, masking field volatil dari daftar eksplisit (`createdAt`, `updatedAt`, durasi telemetry) — ID tidak dimask karena seed deterministik.
4. **Replay (stack baru)**: reset DB ke snapshot yang sama, login per persona ke Nest (`/auth/login` → cookie), replay manifest ke `:4000`, diff terhadap golden. Selisih apa pun = gagal gate.
5. **Header**: bandingkan `content-type` + status; `Server-Timing`/`X-Cache`/`x-served-by` dikecualikan dari diff (informasional).
6. **CI**: job `parity:<domain>` dijalankan saat domain masuk staging; seluruh suite jalan nightly sampai Fase 10. Kasus khusus: multipart upload (file biner fixture), `uploads/[...path]` (bandingkan byte + MIME), cron (header secret benar/salah, dan simulasi lock-held → 409).

---

## 6. Urutan Migrasi per Wave (semua domain)

| Wave | Fase | Domain / route group | Route | Catatan kunci | Estimasi |
|---|---|---|---|---|---|
| 0 | F3 | `tim` (+`anggota`, `bahan` nested) | 6 | Pilot; composition root ada; jadi template | 2–3 hari |
| 1 | F4 | `jabatan`, `kategori-pekerjaan`, `wilayah`, `unit-kerja`, `periode`, `pegawai` (+`reset-password`, `toggle-active`), `anggota-tim/check-ketua` | ±16 | CRUD referensi; 3 punya composition root; `pegawai` butuh composition baru + `buildPegawaiListScope` | 4–5 hari |
| 2 | F5 | `iku` (+`terima`, `turunkan`, `revisi`, `revisi/approve`, `revisi/reject`), `rk-ketua`, `proyek` (+`bahan`), `kegiatan` (+`bahan`, `rk-anggota` nested), `rk-anggota` (+`anggota` nested) | ±20 | Cascade approval IKU = state machine — parity ekstra teliti; list-scope helpers dipakai berat | 6–7 hari |
| 3 | F6 | `penugasan-target` (+`terima`, `revisi`, `revisi/approve`, `revisi/reject`), `siklus-penugasan` (+`close`, `release`, `schedule-release`), `cron/penugasan` (4 route) | ±14 | CronSecretGuard + CronLockService; tergantung refactor `INotificationService` (F0); ganti URL scheduler saat aktivasi | 5–6 hari |
| 4 | F7 | `aktivitas` (13 route: approve-proposal, lampiran + approve/reject, mark-reviewed, submit-review, verify, bulk, propose, dll.), `bahan` (+`tags`, `fetch-metadata`), `upload`, `uploads/[...path]` | ±18 | Domain terbesar; `canAccessAktivitas` traversal; StorageService + multer + serving terautentikasi; parity biner | 7–8 hari |
| 5 | F8 | `integrations/kipapp` (batches, import, reprocess), `notifications` (+`[id]/read`), `dashboard/metrics`, `search`, `rencana-kinerja` | ±10 | Read lintas-domain (agregasi banyak repo) → **paling akhir** by design; cache-aside namespace dashboard/search/rencana-kinerja; KIPAPP fetch eksternal → service (Bull queue = backlog) | 5–6 hari |
| 6 | F9–F10 | Cutover frontend + cleanup | — | §3 Fase 9–10 | 5–6 hari |

(Angka route per wave ±, total = 81 route / 125 handler; rekonsiliasi final dilakukan saat menyusun manifest parity per wave. Endpoint baru yang muncul selama migrasi — mis. template-kegiatan/notulen bila jadi — masuk ke wave domain induknya.)

---

## 7. Matriks Env Var & Perubahan CI

| Env | `apps/web` (transisi) | `apps/web` (akhir) | `apps/api` | Catatan |
|---|---|---|---|---|
| `DATABASE_URL` | ✅ (route lama) | ❌ | ✅ | DB sama, schema sama |
| `REDIS_URL` | ✅ | ❌ | ✅ | |
| `AUTH_SECRET`/`NEXTAUTH_SECRET`, `AUTH_URL` | ✅ | ❌ (hapus F10) | ❌ | Jangan hapus sebelum F10 (rollback auth) |
| `JWT_SECRET` | ✅ (middleware ringan F9) | ✅ | ✅ **baru** | HS256 |
| `API_ORIGIN`, `MIGRATED_API_PREFIXES` | ✅ **baru** | tergantung topologi F10 | ❌ | kendali rewrite/rollback |
| `CRON_SECRET` | ✅ (sampai wave 3) | ❌ | ✅ | nilai sama |
| `API_PROFILE` | ✅ | ❌ | ✅ | telemetry |
| `UPLOAD_DIR`, `PORT`, `COOKIE_SECURE`/`COOKIE_DOMAIN` | ❌ | ❌ | ✅ **baru** | path upload = lokasi lama |
| `NEXT_PUBLIC_APP_URL` | ✅ | ✅ | ❌ | |

**CI**: (1) workspace install + `pnpm -r lint/typecheck/build`; (2) `packages/core` purity gate + `tests/api` (service Postgres); (3) `apps/api` e2e supertest (Postgres+Redis service); (4) job parity per domain (staging) + nightly full; (5) build & deploy terpisah `apps/web`/`apps/api`.

---

## 8. Definition of Done

- [ ] **81 route / 125 handler** parity (status + shape respons ternormalisasi identik, dibuktikan golden suite §5).
- [ ] Core purity: `packages/core` nol import framework; `INotificationService` menggantikan `notifyTimKetua` di use case.
- [ ] Login B1 + RBAC (PPK/ADMIN_HR/ATASAN/PEGAWAI) + seluruh list-scope helpers lulus e2e; `auth/me` shape = sesi NextAuth lama.
- [ ] Cron 4 endpoint: secret guard 403, advisory-lock 409, hasil job identik; scheduler eksternal menunjuk Nest.
- [ ] Upload + serving `uploads/[...path]` (MIME + auth + anti-traversal) berfungsi; file lama tetap terbaca.
- [ ] KIPAPP import/batches/reprocess berfungsi.
- [ ] Cache invalidation Redis berjalan; alur dashboard/search/rencana-kinerja terverifikasi tidak basi (audit §1.5 selesai + mitigasinya).
- [ ] `packages/core/tests` (eks `tests/api`) hijau; e2e supertest menggantikan seluruh `tests/integration/api`.
- [ ] Frontend hanya memanggil API Nest; `app/api/v1`, `infrastructure/auth` NextAuth, dependency `next-auth` terhapus; 23 file konsumen sesi sudah pindah ke context baru.
- [ ] Swagger aktif; docs (ARCHITECTURE/CLAUDE/GUIDE) diperbarui.

---

## 9. Risiko & Mitigasi (diperbarui)

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Cookie NextAuth (JWE, chunked) ≠ JWT Nest | Sesi putus saat transisi | Dual-login dideploy **sebelum** prefix pertama aktif + login ulang sekali (diumumkan, low-traffic); `AUTH_SECRET` dipertahankan sampai F10 untuk rollback; cleanup stale chunked cookie diuji |
| 67 route lama shape respons tidak seragam | Parity "lolos" padahal frontend rusak | **Tanpa** ResponseInterceptor global (§1.9); golden fixtures menangkap shape aktual; normalisasi shape = backlog pasca-cutover |
| 125 handler, regresi diam-diam | Bug produksi | Strangler per-prefix env-driven; rollback 1 env var; parity gate per wave; monitor 48 jam |
| `revalidateTag` hilang | Data basi dashboard/search/rencana-kinerja | Audit F0; fallback `no-store`/TTL Redis; uji manual flow terkait di gate wave 5 |
| Cron double-run / hilang saat transisi | Job ganda atau tidak jalan | Advisory lock Postgres yang sama di kedua stack (DB sama) → aman overlap; cutover = ganti URL scheduler, satu wave khusus |
| Rewrite `afterFiles` tidak menimpa route lama | Traffic tidak pindah | Wajib `beforeFiles` (§3 F3); verifikasi via header `x-served-by` dari Nest |
| Middleware NextAuth memblokir prefix yang migrasi | 401/redirect salah | Update matcher middleware per aktivasi prefix (checklist wave) |
| Upload semantik beda (multer vs formData), path traversal | Lampiran rusak / celah keamanan | StorageService + parity biner; `UPLOAD_DIR` = path lama; review keamanan controller serving |
| `aktivitas` (13 route, traversal `canAccessAktivitas`) kompleks | Otorisasi bocor | Port helper apa adanya (SessionLike, §1.4); kasus persona lengkap di manifest parity |
| Type drift web↔api | Bug runtime | `packages/contracts` sumber tunggal Zod+DTO; CI typecheck lintas workspace |
| KIPAPP long-running | Timeout | Service biasa dulu (parity); Bull queue = improvement pasca-migrasi |
| Estimasi meleset (96 use case, 125 handler vs angka proposal lama) | Jadwal molor | Estimasi direvisi 7–9 minggu; wave 4–5 (aktivitas + cross-domain) diberi buffer terbesar |

---

## 10. Apakah harus migrasi? (sanity check & go/no-go)

Tidak berubah dari proposal: NestJS bernilai bila butuh scale BE terpisah dari FE, message queue, websocket gateway, DI/module formal, Swagger. Clean Architecture saat ini **sudah** memberi sebagian besar manfaat itu — biaya riil kini **7–9 minggu** + risiko auth.

**Titik keputusan go/no-go: setelah Fase 0–3 (pilot `tim`).** Jika parity pilot mulus → lanjut wave 1–5. Jika tidak → sunk cost hanya ±2 minggu, dan hasil Fase 0–1 (purity core + monorepo + parity harness) tetap bernilai sebagai perbaikan struktur terlepas dari migrasi.
