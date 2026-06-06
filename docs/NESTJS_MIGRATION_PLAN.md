# Rencana Migrasi Backend: Next.js API Routes → NestJS

Status: **Proposal** · Dibuat: 2026-06-03 · Strategi: **Strangler Fig** (bertahap, tanpa big-bang rewrite)

---

## 0. Ringkasan Eksekutif

Clean Architecture yang sudah ada membuat migrasi ini **sedang**, bukan rewrite total.
Layer `src/core/**` (entities, use-cases, repository interfaces) **framework-agnostic** → pindah hampir tanpa ubahan.
Yang ditulis ulang: HTTP boundary (68 route handler), auth (NextAuth → Passport/JWT Guard), DI wiring (composition root → Nest Module), dan integrasi Next-specific (cache `revalidateTag`, file upload, KIPAPP).

| Metrik | Jumlah | Nasib di NestJS |
|---|---|---|
| `core/entities` | 19 | **Copy as-is** |
| `core/use-cases` | 83 | **Copy as-is** (constructor DI cocok) |
| `core/repositories` (interface) | 19 | **Copy as-is** (jadi DI token) |
| `infrastructure/.../repositories` (Prisma) | 18 | Copy, inject `PrismaService` |
| `shared/validations` (Zod) | 19 | Reuse via `nestjs-zod` |
| `app/api/v1/**/route.ts` | 68 | **Tulis ulang** → Controller |
| `infrastructure/auth/**` | 5 | **Ganti** → Passport JWT + Guard |
| `application/composition/**` | per-domain | **Ganti** → `@Module providers` |
| `interface-adapters/http/**` | 3 | **Ganti** → `ExceptionFilter` + interceptor |

**Estimasi**: 1 dev fokus, **3–5 minggu** untuk parity penuh + regression test 68 endpoint.
**Bottleneck**: auth (JWT NextAuth ≠ Passport) dan re-test endpoint, bukan core logic.

---

## 1. Keputusan Arsitektur (ambil dulu sebelum koding)

### 1.1 Topologi deploy
- **Opsi A — Repo terpisah** (`kinara-api` NestJS standalone + `kinara-web` Next.js frontend-only).
  - Plus: pemisahan bersih, scale independen.
  - Minus: 2 deploy, 2 CI, share types via npm package / openapi codegen.
- **Opsi B — Monorepo** (turborepo/nx: `apps/web`, `apps/api`, `packages/core`, `packages/contracts`).
  - **Rekomendasi.** Core dipindah ke `packages/core` dipakai bareng. Type sharing gratis.

### 1.2 Auth — paling berisiko
NextAuth v5 menulis cookie JWT terenkripsi (JWE, A256GCM) dengan `AUTH_SECRET`. NestJS pakai Passport biasanya JWT bertanda (HS256/RS256). **Tidak kompatibel byte-for-byte.**

Pilih satu:
- **B1 — Cutover bersih**: NestJS terbitkan JWT sendiri (`@nestjs/jwt` HS256). Frontend pindah ke login endpoint baru. Semua user wajib login ulang sekali. **Paling sederhana, rekomendasi.**
- **B2 — Co-exist**: NestJS mendekripsi cookie NextAuth pakai `jose` + `AUTH_SECRET` yang sama selama transisi. Rumit; hanya kalau "login ulang" tidak dapat diterima.

### 1.3 Validasi
Pertahankan Zod (jangan rewrite ke class-validator). Pakai `nestjs-zod` → `ZodValidationPipe`. 19 file validasi reuse langsung.

### 1.4 Cache
`revalidateTag`/`next/cache` adalah Next-only → buang. Layer `cache-aside` (Redis) sudah ada di `infrastructure/cache` → portable. Ganti pemanggil `revalidateTag` dengan invalidasi Redis langsung.

---

## 2. Target Struktur NestJS

```
apps/api/                          # NestJS app
  src/
    main.ts                        # bootstrap, CORS, global pipe/filter
    app.module.ts
    prisma/
      prisma.service.ts            # OnModuleInit connect, ganti singleton
      prisma.module.ts             # @Global
    auth/
      auth.module.ts
      auth.service.ts              # validateUser (port dari authorize())
      jwt.strategy.ts              # Passport JWT
      jwt-auth.guard.ts
      roles.guard.ts               # port hasAdminRole / scoping
      current-user.decorator.ts    # @CurrentUser() ganti session.user
    common/
      filters/app-exception.filter.ts   # port map-error-to-http
      interceptors/response.interceptor.ts # bentuk {success,data,total}
      zod-validation.pipe.ts
    modules/
      tim/
        tim.controller.ts          # port app/api/v1/tim/route.ts
        tim.module.ts              # providers: use-cases + repos (port composition/tim.ts)
      iku/ rk-ketua/ proyek/ ...   # 1 module per domain
      integrations/kipapp/
      uploads/
packages/
  core/                            # PINDAH src/core apa adanya
    entities/ repositories/ use-cases/
  contracts/                       # DTO + Zod schema dipakai web & api
apps/web/                          # Next.js, frontend only (hapus app/api)
```

---

## 3. Fase Migrasi (Strangler Fig)

Prinsip: NestJS jalan **paralel** di port lain (mis. `:4000`). Next.js `rewrites` proxy `/api/v1/*` ke NestJS per-domain. Pindah domain satu per satu; rollback = hapus rewrite.

### FASE 0 — Fondasi (≈3–4 hari)
1. Setup monorepo (turborepo). Pindah `src/core` → `packages/core`, `src/shared/validations` + DTO → `packages/contracts`. Fix path alias.
2. Scaffold `apps/api` NestJS. Tambah `PrismaService` (`OnModuleInit`/`OnModuleDestroy`) menggantikan singleton `prisma/client.ts`.
3. Port error mapping:
   - `map-error-to-http.ts` → `AppExceptionFilter` (`@Catch(AppError)`), mapping `code` → status sama persis (400/403/404/409/500).
   - `with-error-mapping` tidak perlu lagi (filter global menangkap throw).
4. Port response shape `{ success, data, total }` → `ResponseInterceptor` global.
5. Port `ZodValidationPipe` (`nestjs-zod`).
6. **Auth (B1)**:
   - `AuthService.validateUser(email,password)` = port `authorize()` dari `auth.config.ts` (cari user + pegawai+unitKerja, cek `isActive`, `verifyPassword`).
   - `POST /api/v1/auth/login` → terbitkan JWT berisi `{ id, pegawai }` (payload sama dgn token NextAuth sekarang).
   - `JwtStrategy` decode → `request.user`. `@CurrentUser()` decorator ganti `session.user`.
   - `RolesGuard` + helper port dari `hasAdminRole`, `getPegawaiIdFromSession`, scoping `getScopedTimFilters`.
   - **Gate keberhasilan fase**: login → akses 1 endpoint sehat (mis. `GET /tim`).

### FASE 1 — Domain pilot (≈2–3 hari)
Migrasi `tim` (sudah punya composition root, contoh terbaik).
- `tim.module.ts`: providers = port 1:1 dari `composition/tim.ts` (`resolveCreateTimUseCase` → factory provider).
- `tim.controller.ts`: tiap export `GET/POST/PATCH/DELETE` → method `@Get()/@Post()` dst.
  - `auth()` → `@UseGuards(JwtAuthGuard)` + `@CurrentUser()`.
  - `hasAdminRole` gate → `@UseGuards(RolesGuard)` + `@Roles('PPK','ADMIN_HR')`.
  - Zod `safeParse` → `@Body(ZodValidationPipe)` / `@Query(...)`.
  - `result.ok ? ok(...) : throw result.error` → return value (interceptor bungkus), throw `AppError` (filter tangani).
- Aktifkan rewrite `/api/v1/tim` → NestJS. Smoke test + bandingkan respons lama vs baru.
- **Tetapkan pola controller jadi template** untuk sisa domain.

### FASE 2 — Migrasi domain massal (≈2 minggu)
Per domain (urut dari simple → kompleks), masing-masing: module + controller + rewrite + test.
Urutan saran:
1. `iku`, `pegawai`, `unit-kerja`, `organizations` (CRUD lurus)
2. `rk-ketua`, `proyek`, `rk-anggota`, `iki-anggota`, `kegiatan`
3. `aktivitas` (+ authorization traversal hierarki — port `canAccessAktivitas`)
4. `tim/[id]/anggota`, `kegiatan/[id]/rk-anggota`, M2M nested routes
5. `bahan` (+ tags, fetch-metadata)
6. `notifications`

Tiap endpoint: ganti `revalidateTag(...)` → invalidasi Redis (`bumpCacheVersions`) langsung.

### FASE 3 — Integrasi Next-specific (≈3–4 hari)
- **File upload** (`upload`, `aktivitas/[id]/lampiran`, `uploads/[...path]`): Next `formData()`/route serving → NestJS `FileInterceptor` (multer) + `@Res` stream / static serve. Cek storage backend (lokal/blob) — port adapter `infrastructure/storage`.
- **KIPAPP** (`integrations/kipapp/import`, `batches`, `raw-payloads/[id]/reprocess`): logika fetch eksternal pindah ke service; kalau ada long-running → pertimbangkan `@nestjs/bull` queue (nilai tambah NestJS).
- **`bahan/fetch-metadata`**: server-side fetch URL metadata → service biasa.

### FASE 4 — Frontend cutover (≈1–2 hari)
- `api-client.ts`: `BASE_URL = "/api/v1"` → env `NEXT_PUBLIC_API_URL` (URL absolut NestJS). **1 baris inti** + tambah kirim `Authorization: Bearer`.
- Ganti pemakaian `useSession`/`getSafeSession` (NextAuth) di frontend → context auth baru yang simpan JWT (httpOnly cookie via NestJS, atau localStorage). 18 file presentation pakai api-client; sebagian besar otomatis ikut.
- Hapus `app/api/v1/**`, `middleware.ts` auth, dependency `next-auth` dari web.
- Aktifkan CORS di NestJS untuk origin web.

### FASE 5 — Cleanup & hardening (≈2–3 hari)
- Hapus rewrite proxy (langsung ke NestJS).
- Pindah test `tests/api/*` (Vitest) → NestJS e2e (`supertest`) atau pertahankan Vitest hit HTTP.
- Swagger (`@nestjs/swagger`) auto-doc — bonus yang tak ada di Next.
- Update `docs/ARCHITECTURE.md`, `CLAUDE.md`, `GUIDE.md`.

---

## 4. Pemetaan Pola (lama → baru) — referensi koding

| Next.js (sekarang) | NestJS (target) |
|---|---|
| `export async function GET(req)` | `@Get() find(@Query() q)` |
| `const session = await auth()` + 401 | `@UseGuards(JwtAuthGuard)` + `@CurrentUser() user` |
| `if(!hasAdminRole(session)) 403` | `@UseGuards(RolesGuard)` `@Roles('PPK','ADMIN_HR')` |
| `Schema.safeParse(...)` + throw `ValidationError` | `@Body(new ZodValidationPipe(Schema))` |
| `resolveListTimUseCase()` (composition) | inject via constructor (provider di module) |
| `withErrorMapping(async()=>...)` | dihapus — global `AppExceptionFilter` |
| `ok(data,{total})` / `created(...)` | `return {data,total}` — `ResponseInterceptor` |
| `mapErrorToHttp` switch code→status | `@Catch(AppError)` filter, switch identik |
| `revalidateTag(tag)` | `bumpCacheVersions([...])` (Redis, sudah ada) |
| `prisma` singleton import | `constructor(private prisma: PrismaService)` |

**Catatan portabilitas use-case**: `result.ok`/`result.value`/`result.error` (`shared-kernel/Result`) ikut pindah ke `packages/core` tanpa ubahan. Controller hanya `if(!result.ok) throw result.error`.

---

## 5. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Auth cookie NextAuth ≠ Passport JWT | User ke-logout, sesi putus | Pilih B1 (cutover bersih), umumkan login ulang sekali; lakukan saat low-traffic |
| 68 endpoint, regresi diam-diam | Bug produksi | Strangler per-domain + bandingkan respons lama/baru per endpoint; snapshot test |
| `revalidateTag` hilang → cache basi | Data stale di UI | Audit tiap pemanggil, ganti ke Redis invalidation, test manual view dashboard/search |
| File upload semantik beda (multer vs formData) | Upload rusak | Migrasi `uploads` paling akhir, test E2E lampiran aktivitas |
| Type drift web↔api | Bug runtime | `packages/contracts` jadi sumber tunggal DTO+Zod |
| KIPAPP long-running di serverless→node | Timeout beda | Pindah ke Bull queue saat migrasi integrasi |

---

## 6. Definition of Done
- [ ] 68 endpoint parity (status code + shape respons identik).
- [ ] Login + RBAC (PPK/ADMIN_HR/ATASAN/PEGAWAI scoping) lulus test.
- [ ] Upload + serve lampiran berfungsi.
- [ ] KIPAPP import/reprocess berfungsi.
- [ ] Cache invalidation tetap jalan (dashboard/search/rencana-kinerja).
- [ ] `tests/api/*` hijau di harness baru.
- [ ] Frontend hanya panggil NestJS; `app/api/v1` + `next-auth` dihapus dari web.
- [ ] Docs (ARCHITECTURE/CLAUDE/GUIDE) diperbarui.

---

## 7. Apakah harus migrasi? (sanity check)
NestJS menang kalau butuh: microservice, message queue, websocket gateway, DI/module formal, Swagger, scale BE terpisah dari FE.
Kalau tujuan cuma "lebih rapi" — Clean Architecture di sini **sudah** memberi sebagian besar manfaat itu. Pertimbangkan biaya 3–5 minggu + risiko auth vs nilai nyata.
