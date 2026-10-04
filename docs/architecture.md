# Arsitektur — Kinara

Kontrak ini mengikuti working tree. `eslint.config.mjs` menegakkan pagar; bila narasi berbeda, source/config executable menang. [API](api.md), [database](database.md), [operasi](operations.md), [pengembangan](development.md).

## Prinsip

Clean Architecture (Robert C. Martin) yang diadaptasi untuk Next.js App
Router:

| Prinsip | Penjelasan |
|---|---|
| **Dependency Rule** | Dependensi hanya mengalir ke dalam. `core/` tidak tahu Next.js, Prisma, React, atau HTTP. |
| **Framework Independence** | Business logic di `src/core/` bisa dites tanpa HTTP/DB. |
| **Interface Segregation** | Tiap domain punya repository interface sendiri dengan DTO dan filter spesifik. |
| **Single Responsibility** | Satu use case = satu operasi bisnis, satu class, satu method `execute()`. |
| **Composition Root tunggal** | Perangkaian port ke adapter konkret hanya di `src/application/composition/`. |

## Tech stack

| Area | Versi aktif / sumber |
|---|---|
| Framework | Next.js 16.3.3, React 19.2.8 |
| Bahasa | TypeScript 5.9.3, strict |
| Database | PostgreSQL 16 (Compose), Prisma CLI/client 7.8.0, adapter-pg 7.10.0 |
| Cache | Redis 7 (Compose), ioredis 5.11.0 |
| Auth | NextAuth 5.0.0-beta.32; cookie web + bearer mobile |
| UI | Tailwind 3.4.19, shadcn/ui, Radix, Geist 1.7.0 |
| Data/form | React Query 5.100.6, React Hook Form 7.74.0, Zod 4.5.4 |
| Push | firebase-admin 14.2.0 |
| Pengujian | Vitest 3.2.6, Playwright 1.61.0 |
| Runtime/paket | Docker dan CI Node 22; packageManager pnpm 12.6.0 |

Versi dependency adalah versi resolved importer runtime dari **seluruh** `pnpm-lock.yaml` multi-document; header package-manager tidak menggantikan importer. Versi server/container berasal dari Dockerfile, Compose, dan CI; `package.json` menentukan script serta packageManager.

## System context

```mermaid
C4Context
    title System context — Kinara

    Person(pegawai, "Pegawai / ASN", "Merencanakan dan memantau pekerjaan.")
    Person(ketua, "Ketua Tim", "Mengelola rencana dan tugas tim.")
    Person(ppk, "PPK / Admin HR", "Mengelola periode, IKU dan pegawai.")

    System(kinara, "Kinara", "Aplikasi perencanaan dan pelacakan kinerja ASN.")
    System(mobile, "Kinara Mobile", "Android client, bearer JWT + FCM.")

    SystemDb(postgres, "PostgreSQL 16", "Penyimpanan relasional utama.")
    SystemDb(redis, "Redis 7", "Cache untuk dashboard metrics, search, rencana kinerja.")

    Rel(pegawai, kinara, "HTTPS")
    Rel(ketua, kinara, "HTTPS")
    Rel(ppk, kinara, "HTTPS")
    Rel(mobile, kinara, "HTTPS /api/v1, bearer JWT")
    Rel(kinara, postgres, "Prisma ORM / TCP 5432")
    Rel(kinara, redis, "TCP 6379, opsional (BYPASS tanpa REDIS_URL)")
```

Tanpa `REDIS_URL` atau saat Redis gagal, request **tetap berjalan** dengan
status `BYPASS` — cache tidak boleh menjatuhkan API. Invalidasi hanya
setelah write/transaksi sukses.

## Struktur dan lapisan

### Bentuk folder

```
src/
  core/                  aturan domain murni. Tak boleh tahu Next, Prisma, React.
    entities/            tipe domain (private constructor + toJSON)
    use-cases/           orkestrasi domain yang butuh repository
    services/            fungsi murni tanpa I/O
    repositories/        antarmuka saja, tanpa implementasi
    ports/               antarmuka ke dunia luar (notifier, direktori Menara)
    errors/
  application/           orkestrasi
    composition/<fitur>.ts  satu-satunya tempat infrastruktur dirakit
    policies/ services/  (termasuk cached-data-service.ts, 'use cache')
  infrastructure/        pelaksana: database, auth, cache, Menara, notifikasi, uploads
  interface-adapters/
    http/                api-response, unwrap, map-error-to-http, with-error-mapping
  presentation/
    components/<fitur>/  komponen dipakai >=2 route, dikelompokkan per fitur
    components/ui/       komponen design system (dikecualikan max-lines)
    hooks/ providers/
  shared/                constants, lib, utils, validations (skema Zod)
  shared-kernel/         result.ts, error-code.ts — nol dependensi pustaka
  app/                   (auth)/, (dashboard)/, api/v1/ — page, layout,
                         loading, error + komponen 1-pemakai
```

Lapisan `core/` sengaja datar — `core/use-cases/` dan
`presentation/components/` sudah dikelompokkan per fitur, sedangkan
`core/repositories/` berisi file sedikit yang bernama jelas. Subfolder dipakai
begitu daftar file di satu folder tak lagi bisa dipindai sekali lihat.

`core/services/` vs `core/use-cases/`: kalau fungsinya murni — tanpa
repository, tanpa I/O — ia **service**, dan UI boleh mengimpornya supaya
klien menegakkan aturan yang sama dengan server. Begitu ia butuh repository,
ia **use case**, dan hanya boleh dirakit di `application/composition/`.

### Arah dependensi

```
app/ ─────────► application/composition ─────────► core/
presentation/ ─┘                    │
                                    └──► infrastructure/ ──► core/
```

- `core/` tidak mengimpor apa pun kecuali `shared-kernel/` dan `shared/utils`.
- `app/` dan `presentation/` mencapai domain **hanya** lewat
  `application/composition/`. Impor tipe (DTO, view) boleh menyeberang.
- `infrastructure/` mengimplementasikan antarmuka milik `core/`, tak pernah
  sebaliknya. Baris Prisma tidak keluar dari lapisan ini; client digenerate
  ke `src/infrastructure/database/prisma/generated/` dengan barrel
  kompatibilitas `generated-client.ts`.

### Pagar yang ditegakkan

`eslint.config.mjs`, semuanya level `error`:

| Lingkup | Dilarang |
|---|---|
| `src/core/**` | `generated`, `infrastructure`, `application`, `presentation`, `interface-adapters`; `next`, `next-auth`, `@prisma/client`, `react`, `react-dom` |
| `src/app/**` | `infrastructure/database`, `generated`; `@/core/use-cases/**` sebagai nilai (tipe boleh) |
| `src/presentation/**` | `infrastructure`, `generated`; `@/core/use-cases/**` sebagai nilai (tipe boleh) |
| `**/actions.ts` | `infrastructure/database`, `generated` |
| `page.tsx`, `layout.tsx` | `@tanstack/react-query`, `swr` |
| `src/**` | file >600 baris (kecuali `presentation/components/ui/**` dan `generated/**`) |

Pengecualian pra-pagar dicatat di `eslint.legacy-allowlist.mjs` dengan batas
atas `MAX` per kategori — memuat konfigurasi gagal kalau jumlah entri
melewati `MAX`, jadi menambah pengecualian selalu terlihat di review.
**Setiap PR pembersihan wajib menurunkan `MAX`.** Keadaan kini:
`LAYER_MAX = 0`, `CLIENT_FETCH_MAX = 0`, `SIZE_MAX = 3`. Path route App
Router mengandung `(group)`/`[param]` yang bagi minimatch adalah sintaks
glob — setiap entri dilewatkan `escapeGlob()`.



### Entry point


| Kebutuhan | Bentuk |
|---|---|
| Baca untuk halaman web | Server Component memanggil use case langsung lewat composition + `unwrap()`. **Bukan** `fetch` ke route handler sendiri: saat build tak ada server yang mendengarkan, dan saat runtime itu satu perjalanan HTTP sia-sia. Paritas otorisasi dengan route: policy yang sama diterapkan ulang di server. |
| Mutasi dari klien web | Route handler `/api/v1/**` (Route V2) lewat React Query mutation, lalu `router.refresh()`. Kinara tidak memakai Server Action untuk mutasi — kontrak route adalah sumber kebenaran yang sudah teruji test API. |
| Konsumen di luar aplikasi web | Route handler `/api/v1/**` adalah **kontrak first-class untuk `kinara-mobile`** — kontrak response `{success,data}`/`{error,code}` dijaga test API, tidak boleh berubah diam-diam. Route tidak dihapus saat halaman web berhenti memakainya. |
| Kebutuhan klien sejati | React Query — polling notifikasi, optimistic update, infinite scroll, autocomplete yang bergantung input, query pendukung dialog. **Bukan** data awal halaman. |

Halaman yang mengambil data awal lewat `useQuery` dari klien sudah tidak
ada; pagar `page.tsx`/`layout.tsx` menolak `@tanstack/react-query` dan `swr`.

## Aliran request

### Autentikasi

```
Browser → POST /api/auth/[...nextauth]
  ├─ 1. Credentials provider menerima { email, password }
  ├─ 2. Validasi input Zod (src/shared/validations/)
  ├─ 3. Prisma query: User + Pegawai + UnitKerja
  ├─ 4. bcryptjs.compare(password, user.password)
  │       └── Gagal → NextAuth return null → error di UI
  ├─ 5. JWT callback: encode {id, email, name, pegawai, role} ke token
  │       (strategy: 'jwt' di src/infrastructure/auth/auth.config.ts,
  │        PrismaAdapter hanya untuk persist Account/Session)
  ├─ 6. Session cookie httpOnly disimpan di browser
  └─ 7. Redirect → /dashboard
```

Login mobile publik: `POST /api/v1/auth/login` — bearer JWT dengan rate
limit kegagalan (`src/infrastructure/auth/login-rate-limit.ts`) dan pesan
kegagalan generik. `auth()` di `src/infrastructure/auth/auth.ts` adalah
facade bersama cookie NextAuth dan bearer; **bearer selalu menang, dan
bearer invalid tidak boleh fallback ke cookie.**

Gate kasar: `proxy.ts` di root → `src/infrastructure/auth/middleware.ts`
dengan path gate di `protected-paths.ts`. Butuh session: `/dashboard/*` dan
`/api/v1/*`; dikecualikan `/api/v1/cron/*` dan `POST /api/v1/auth/login`.
Proxy hanya gate kasar — setiap route tetap melakukan auth dan policy
otoritatif per request.

### API request (Route V2)

```
Client → POST /api/v1/iku
  ├─ withErrorMapping() membungkus handler
  ├─ auth() → 401 jika tak ada session
  ├─ role-policy: isPPK() / isAdminOrHR() → 403 jika kurang
  ├─ CreateIKUSchema.safeParse(body) → 400 jika invalid
  ├─ resolveCreateIKUUseCase() dari application/composition/iku.ts
  ├─ unwrap(await useCase.execute(data))
  │     └─ use case → repository → PostgreSQL (filter deletedAt: null)
  │        kegagalan terduga = err(AppError), bukan throw
  └─ created()/ok() → 201 { success: true, data: {...} }
     atau mapErrorToHttp(error) → { error, code, details? }
```

Route V2 adalah boundary tipis: tanpa try/catch berulang, tanpa
instansiasi repository langsung, tanpa logika bisnis, tanpa otorisasi di
`src/shared/`. Kontrak response dan pemetaan status:
[api.md](./api.md). Route agregat read-only — `dashboard/metrics`,
`search`, `rencana-kinerja` — dibungkus `withApiTelemetry` (Server-Timing +
status cache) dan dibaca lewat `cacheAside(key, ttlSeconds)`; shape
respons `{ success, data, … }` tetap identik.

### Otorisasi hierarki

```
Request ke resource (mis. RK Anggota)
  ├─ 1. auth() → 401 jika tak ada session
  ├─ 2. Role check (resource organisasi) — src/application/policies/role-policy.ts:
  │       isPPK() (IKU) / isAdminOrHR() (PPK + ADMIN_HR)
  └─ 3. Ownership/team check (resource hierarki):
        ├── evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, rkAnggotaId)
        │   ├── isOwner = pegawaiId ∈ AnggotaRKAnggota (M2M)
        │   ├── isKetua = traverse RKAnggota → Proyek → RKKetua → Tim → AnggotaTim
        │   └── allowed = isOwner || isKetua
        └── evaluateAktivitasAccessPolicy(prisma, pegawaiId, aktivitasId)
            ├── traverse Aktivitas → Kegiatan → Proyek
            └── delegate ke evaluateRKAnggotaAccessPolicy
```

Matrix akses:

| Resource | PPK / ADMIN_HR | Ketua Tim | Anggota Tim |
|---|---|---|---|
| IKU | CRUD | — | — |
| RK Ketua | CRUD | CRUD | READ |
| Proyek | CRUD | CRUD | READ |
| RK Anggota | CRUD | CRUD (semua) | CRUD (milik sendiri) |
| Kegiatan | CRUD | CRUD (semua) | READ |
| Aktivitas | CRUD | CRUD (semua) | CRUD (milik sendiri) |

Policy hidup di `src/application/policies/`: `role-policy.ts`,
`access-{aktivitas,bahan,kegiatan,laporan-bulanan,proyek,rk-anggota,siklus,tim-bahan}-policy.ts`,
`team-membership.ts`, `unit-scope-policy.ts`. Penyembunyian UI bukan
otorisasi.



### Data


`prisma/schema.prisma` adalah sumber kebenaran skema, enum, dan relasi —
detail lengkap (ERD, tabel, index, konvensi) di [database.md](./database.md).
Poin arsitektural:

- **Hierarki kinerja**: PeriodeKinerja → IKU → RKKetua → Proyek →
  Kegiatan / RKAnggota (M2M Pegawai via AnggotaRKAnggota) → Aktivitas.
- **Aktivitas dual-path**: `rkAnggotaId` wajib, `kegiatanId` opsional; bila
  terisi, use case memvalidasi `Kegiatan.proyekId === RKAnggota.proyekId`.
  Relasi Kegiatan↔RKAnggota **derived** dari baris `aktivitas` — tabel
  junction `kegiatan_rk_anggota` sudah dihapus.
- **Proyek multi-PIC**: `proyek_pic` (M2M + flag `isPrimary`); API proyek
  memetakan field `pic` dari PIC primary demi kompatibilitas UI lama.
- **Soft delete**: `deletedAt` pada model domain; query aktif memfilter
  `deletedAt: null`. Keunikan record aktif dijaga **partial unique index**
  `WHERE deleted_at IS NULL` (migration
  `20260718120000_soft_delete_partial_uniques`) — **jangan** memakai pola
  `@@unique([…, deletedAt])` (NULL di PostgreSQL bersifat distinct sehingga
  pola itu tidak menjaga keunikan).
- **Audit trail (prototype)**: `ActivityLog` menulis diff field-level untuk
  mutasi Pegawai — lihat ADR 0003; rollout entity lain bertahap.

## Model keamanan

Cookie web dan bearer mobile melalui facade auth; bearer selalu menang dan invalid tidak fallback. Proxy root hanya gate kasar; policy hierarki dan unit scope tetap otoritatif. Cron memverifikasi secret secara fail-closed. Soft delete dan partial uniqueness menjaga record aktif. Upload memiliki ownership, signature, quota dan staged claim single-use.

## Integrasi eksternal

Integrasi eksternal: **Menara** (read-only, sync lease + fencing,
`MENARA_READ_ONLY` aktif hanya untuk literal `"true"`) dan **KIPAPP**
(hanya PPK/ADMIN_HR; staging `kipapp_raw_payload` + `kipapp_import_batch`,
idempotensi hash, scope `tim_matriks`/`proyek`, pipeline boleh `PARTIAL`).
Notifikasi: web persist ke PostgreSQL; push FCM ke Android via
`FirebasePushNotificationSender`, fallback aman `NullPushNotificationSender`.

Keputusan terstruktur tercatat sebagai ADR di
[decisions/](./decisions/): 0001 proses pencatatan keputusan, 0002
Result/use case/batas policy authz, 0003 interception activity log.

## Kontrak lint

Pagar di `eslint.config.mjs` dan ceiling di `eslint.legacy-allowlist.mjs`: core bebas layer luar/framework, app/presentation tidak mengakses Prisma, page/layout tanpa query client langsung, batas ukuran file. Allowlist hanya menyusut; `escapeGlob()` menjaga path `(group)`/`[param]`.

## Design decisions

ADR immutable: [0001](decisions/0001-record-architecture-decisions.md) pencatatan keputusan; [0002](decisions/0002-result-use-cases-and-authz-policy-boundaries.md) Result dan batas policy; [0003](decisions/0003-activity-log-interception.md) prototype interception audit Pegawai. Web memakai mutasi route yang menjadi kontrak bersama mobile; Redis opsional tidak mengurangi availability.

## Pengecualian

Seluruh route `/api/v1` memakai pola V2 (composition + `withErrorMapping` +
`unwrap`). Outlier yang diketahui: upload filesystem, sebagian KIPAPP raw
Prisma di batches, dan `CloseSiklus`/`GenerateLaporan` yang masih menerima
`PrismaClient` untuk builder snapshot.

Cron terjadwal (auth `x-cron-secret`, constant-time via
`isValidCronSecret()` — fail-closed):

- `POST /api/v1/cron/penugasan/{open-cycles, close-cycles, release-scheduled, auto-assess}`
- `POST /api/v1/cron/notifikasi/deadline`
- `POST /api/v1/cron/uploads/cleanup`
- `POST /api/v1/cron/integrations/menara`
