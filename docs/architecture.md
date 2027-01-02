# architecture.md — Kinara: Sistem Manajemen Kinerja ASN

> Dokumen ini adalah **single source of truth** untuk arsitektur teknis Kinara. Untuk panduan setup harian dan perintah, lihat [README.md](../README.md) serta [docs/development.md](./development.md). Untuk ADR (Architectural Decision Records), lihat folder [docs/decisions/](./decisions/).

---

## 1. High-Level Architecture

Kinara menggunakan **Clean Architecture** (Robert C. Martin) yang diadaptasi untuk ekosistem **Next.js 16 App Router**. Prinsip utama:

| Prinsip | Penjelasan |
|---------|-----------|
| **Dependency Rule** | Dependencies hanya mengalir ke dalam. `core/` tidak tahu tentang Prisma, Next.js, atau HTTP. |
| **Framework Independence** | Business logic di `src/core/` bersifat framework-agnostic — bisa ditest tanpa HTTP/DB. |
| **Interface Segregation** | Setiap domain punya repository interface sendiri dengan DTO dan filter spesifik. |
| **Single Responsibility** | Satu use case = satu operasi bisnis, satu class, satu method `execute()`. |

### System Context

```mermaid
C4Context
    title System context — Kinara

    Person(pegawai, "Pegawai / ASN", "Plans and tracks own performance tasks.")
    Person(ketua, "Ketua Tim", "Manages team performance plans and member tasks.")
    Person(kepala, "KEPALA / Bagian Umum", "Manages periods, KPIs, and employee records.")

    System(kinara, "Kinara", "Next.js 16 web application. Performance planning and tracking for ASN.")

    SystemDb(postgres, "PostgreSQL 16", "Primary relational store.")
    SystemDb(redis, "Redis 7", "Optional cache with bypass when Redis is unavailable.")

    Rel(pegawai, kinara, "HTTPS")
    Rel(ketua, kinara, "HTTPS")
    Rel(kepala, kinara, "HTTPS")
    Rel(kinara, postgres, "Prisma ORM / TCP 5432")
    Rel(kinara, redis, "Cache / TCP 6379")
```

### Container Diagram

```mermaid
C4Container
    title Container diagram — Kinara

    Person(user, "User (browser)")

    Container(nextjs, "Next.js 16 App", "React 19.2, TypeScript 5.9", "Serves UI (App Router + RSC) and REST API at /api/v1/.")
    ContainerDb(postgres, "PostgreSQL 16", "Primary store", "UUID PKs, soft deletes, snake_case tables.")
    ContainerDb(redis, "Redis 7", "Cache", "docker-compose only. No application reads/writes yet.")

    Rel(user, nextjs, "HTTPS port 3000")
    Rel(nextjs, postgres, "TCP 5432 via Prisma 6")
    Rel(nextjs, redis, "TCP 6379 (future)")
```

### Diagram Layer

```mermaid
graph TD
    subgraph APP["App layer — src/app/"]
        Pages["(dashboard)/ pages"]
        Routes["api/v1/ route handlers"]
    end

    subgraph PRES["Presentation — src/presentation/"]
        Components["components/ — registry @bps, layout, task views"]
        Hooks["hooks/use-*.ts — TanStack Query"]
    end

    subgraph APPMOD["Application — src/application/"]
        Composition["composition/ — dependency wiring (V2 pilot)"]
        Errors["errors/ — typed AppError subclasses"]
        Policies["policies/ — role-policy, access-rk-anggota, access-aktivitas, access-kegiatan, access-siklus, team-membership"]
    end

    subgraph INFRA["Infrastructure — src/infrastructure/"]
        Auth["auth/ — NextAuth v5 config + pengalihan SSO"]
        Repos["database/repositories/ — Prisma*Repository"]
    end

    subgraph CORE["Core — src/core/ (zero external deps)"]
        Entities["entities/ — immutable domain models"]
        Interfaces["repositories/ — interfaces + DTOs"]
        UseCases["use-cases/ — one class per operation"]
    end

    Routes --> Auth
    Routes --> Composition
    Hooks --> PRES
    Pages --> Hooks
    Composition --> UseCases
    Policies --> Interfaces
    UseCases --> Interfaces
    Repos -->|implements| Interfaces
```

### Diagram Layer (Teks)

```
┌─────────────────────────────────────────────────────────────────┐
│  APP LAYER  (src/app/)                                          │
│  Next.js 16 App Router — pages, layouts, API route handlers     │
│  • (auth)/login    • (dashboard)/*/page.tsx   • api/v1/*/route  │
└──────────────────────────┬──────────────────────────────────────┘
                           │ uses
┌──────────────────────────▼──────────────────────────────────────┐
│  INTERFACE ADAPTERS  (src/interface-adapters/)                   │
│  HTTP mappers, error mapper, response helpers                    │
│  • http/api-response.ts   • http/map-error-to-http.ts           │
└──────────────────────────┬──────────────────────────────────────┘
                           │ uses
┌──────────────────────────▼──────────────────────────────────────┐
│  PRESENTATION LAYER  (src/presentation/)                         │
│  React components, TanStack Query hooks, providers               │
└──────────────────────────┬──────────────────────────────────────┘
                           │ uses
┌──────────────────────────▼──────────────────────────────────────┐
│  APPLICATION LAYER  (src/application/)                           │
│  Composition roots, policies, typed errors                       │
└──────────────────────────┬──────────────────────────────────────┘
                           │ implements
┌──────────────────────────▼──────────────────────────────────────┐
│  INFRASTRUCTURE LAYER  (src/infrastructure/)                     │
│  Prisma repositories, NextAuth, external services                │
└──────────────────────────┬──────────────────────────────────────┘
                           │ implements interfaces from
┌──────────────────────────▼──────────────────────────────────────┐
│  CORE LAYER  (src/core/)  ★ Zero external dependencies ★        │
│  Entities, repository interfaces, use cases                      │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Tech Stack & Dependencies

### Framework & Runtime

| Teknologi | Versi | Fungsi |
|-----------|-------|--------|
| **Next.js** | 16.5.0 | Full-stack framework, App Router |
| **React** | 19.x | UI library |
| **TypeScript** | 5.x | Type safety |
| **Node.js** | 24 (Playwright/tooling) | Runtime |

### Database & ORM

| Teknologi | Versi | Fungsi |
|-----------|-------|--------|
| **PostgreSQL** | 16 | Database utama |
| **Prisma** | 6.x | ORM & migration |
| **Redis** | 7 | Optional caching/queue (Docker) |

### Authentication

| Teknologi | Versi | Fungsi |
|-----------|-------|--------|
| **NextAuth v5** | 5.0.0-beta | Session management, JWT |
| **@auth/prisma-adapter** | 2.x | Prisma adapter untuk NextAuth |
| **bcryptjs** | 2.x | Password hashing |

### UI & Styling

| Teknologi | Fungsi |
|-----------|--------|
| **Tailwind CSS 4** | Utility-first CSS; tema dari `@theme` di `src/styles/bps-tokens.css` dan `src/app/globals.css` |
| **Registry shadcn `@bps`** | Primitif dan pola UI (Radix UI + CVA), salinan tanpa suntingan lokal; lihat [registry-ui](registry-ui.md) |
| **Lucide React** | Icon library |
| **Geist** | Font (variable font) |
| **Recharts** | Chart & data visualization |

### State Management & Data Fetching

| Teknologi | Versi | Fungsi |
|-----------|-------|--------|
| **TanStack React Query** | v5 | Server state, caching, mutations |
| **TanStack React Table** | v8 | DataTable dengan sorting/filtering |
| **react-hook-form** | 7.x | Form management |
| **Zod** | 3.x | Schema validation (server + client) |

### Testing

| Teknologi | Fungsi |
|-----------|--------|
| **bun test** | Test runner (`bun:test`, API Jest-compatible) |

### Package Manager

```
bun@1.4.5  (lihat packageManager di package.json)
```

---

## 3. Folder Structure

```
kinara-app/
├── prisma/
│   ├── schema.prisma          # Definisi model database & enum
│   ├── migrations/            # Migration files (SQL)
│   └── seed.ts                # Data awal (admin, contoh pegawai, tim, dst.)
│
├── src/
│   ├── app/                   # [APP LAYER] Next.js App Router entrypoints
│   │   ├── (auth)/            # Route group publik
│   │   │   └── login/         # Halaman login
│   │   ├── (dashboard)/       # Route group terproteksi (auth required)
│   │   │   ├── layout.tsx     # Server-side auth check
│   │   │   ├── dashboard/     # Halaman overview/statistik
│   │   │   ├── iku/           # Halaman Indikator Kinerja Utama
│   │   │   ├── rk-ketua/      # Halaman Rencana Kinerja Ketua
│   │   │   ├── proyek/        # Halaman Proyek
│   │   │   ├── rk-anggota/    # Halaman Rencana Kinerja Anggota
│   │   │   ├── task/          # Halaman Task (Table/Kanban/Gantt/Calendar)
│   │   │   ├── tim/           # Halaman Tim & Anggota
│   │   │   ├── pegawai/       # Halaman Pegawai
│   │   │   ├── rencana-kinerja/ # Overview rencana kinerja
│   │   │   └── capaian/       # Overview capaian kinerja
│   │   └── api/
│   │       ├── auth/          # NextAuth handler ([...nextauth]/route.ts)
│   │       └── v1/            # REST API endpoints per domain
│   │           ├── iku/       # GET list, POST create
│   │           ├── iku/[id]/  # GET detail, PATCH update, DELETE soft-delete
│   │           ├── tim/       # (dan seterusnya untuk semua domain)
│   │           ├── kegiatan/
│   │           ├── kegiatan/[id]/rk-anggota/   # assign/unassign RKAnggota
│   │           ├── aktivitas/
│   │           ├── rk-anggota/[id]/anggota/    # M2M pegawai management
│   │           └── ...
│   │
│   ├── application/           # [APPLICATION LAYER] Orchestration & cross-cutting
│   │   ├── composition/       # Composition roots (factory per domain)
│   │   │   ├── iku.ts         # resolveCreateIKUUseCase(), dst. (pilot V2)
│   │   │   ├── tim.ts
│   │   │   └── kegiatan.ts
│   │   ├── errors/            # Typed error hierarchy
│   │   │   ├── AppError.ts    # Base class dengan code: AppErrorCode
│   │   │   ├── ValidationError.ts
│   │   │   ├── NotFoundError.ts
│   │   │   ├── AuthorizationError.ts
│   │   │   └── ConflictError.ts
│   │   └── policies/          # Authorization policies
│   │       ├── role-policy.ts         # isKepala, isKepalaOrUmum, isSuperAdmin, assertCanManageRoles, canAccessIKU/Pegawai, getScopedTimFilters
│   │       ├── access-rk-anggota-policy.ts
│   │       ├── access-aktivitas-policy.ts
│   │       ├── access-kegiatan-policy.ts
│   │       ├── access-siklus-policy.ts
│   │       ├── unit-scope-policy.ts
│   │       └── team-membership.ts     # isKetuaTim, getMemberTimIds, getKetuaTimIds, isKetuaOfPegawai, isKetuaOfAnyActiveTim
│   │
│   ├── core/                  # [CORE LAYER] ★ Pure business logic, no deps ★
│   │   ├── entities/          # Domain entity classes (13 entities)
│   │   │   ├── IKU.ts         # private props, validate(), update(), softDelete()
│   │   │   ├── Pegawai.ts
│   │   │   ├── Tim.ts
│   │   │   ├── RKKetua.ts
│   │   │   ├── Proyek.ts
│   │   │   ├── RKAnggota.ts
│   │   │   ├── AnggotaRKAnggota.ts  # M2M Pegawai per RKAnggota
│   │   │   ├── Kegiatan.ts
│   │   │   ├── KegiatanRKAnggota.ts # M2M join Kegiatan ↔ RKAnggota
│   │   │   ├── Aktivitas.ts         # Work item (was TaskItem)
│   │   │   └── ...
│   │   ├── repositories/      # Repository interfaces + DTOs (13 interfaces)
│   │   │   ├── IIKURepository.ts
│   │   │   ├── ITimRepository.ts
│   │   │   └── ...
│   │   └── use-cases/         # Business operations (9 domains × ~5 use cases)
│   │       ├── iku/           # CreateIKU, GetIKU, ListIKU, UpdateIKU, DeleteIKU
│   │       ├── tim/
│   │       ├── proyek/
│   │       ├── rk-ketua/
│   │       ├── rk-anggota/
│   │       ├── kegiatan/      # + AssignRKAnggota, UnassignRKAnggota
│   │       ├── aktivitas/     # + BulkCreateAktivitas
│   │       ├── pegawai/
│   │       └── unit-kerja/
│   │
│   ├── infrastructure/        # [INFRASTRUCTURE LAYER] External dependencies
│   │   ├── auth/
│   │   │   ├── auth.config.ts # NextAuth config, Credentials provider, JWT callbacks
│   │   │   ├── auth.ts        # NextAuth instance; PrismaAdapter hanya saat SSO Accounts mati
│   │   │   ├── accounts-sso.ts # Provider OIDC Accounts, verifikasi ID token, pencarian menara_id
│   │   │   ├── sso-flow.ts    # Mulai, callback, dan keluar SSO di sisi web
│   │   │   └── middleware.ts  # Pengalihan halaman SSO (src/proxy.ts)
│   │   └── database/
│   │       ├── prisma/
│   │       │   └── client.ts  # Prisma singleton (hindari connection exhaustion)
│   │       └── repositories/  # Prisma implementations (13 repos)
│   │           ├── PrismaIKURepository.ts
│   │           ├── PrismaTimRepository.ts
│   │           ├── PrismaKegiatanRepository.ts
│   │           ├── PrismaAktivitasRepository.ts
│   │           ├── PrismaAnggotaRKAnggotaRepository.ts
│   │           ├── PrismaKegiatanRKAnggotaRepository.ts
│   │           └── ...
│   │
│   ├── interface-adapters/    # [ADAPTER LAYER] Translasi antara layer
│   │   └── http/
│   │       ├── api-response.ts       # ok(), created(), noContent() helpers
│   │       ├── map-error-to-http.ts  # AppError → HTTP status code
│   │       ├── session.ts            # getPegawaiIdFromSession(), requirePegawaiId()
│   │       ├── unwrap.ts             # Result<T,E> → value atau throw DomainError
│   │       ├── with-error-mapping.ts # Handler wrapper (try/catch + mapError)
│   │       ├── with-api-telemetry.ts # Wrapper read-model: Server-Timing + cache status
│   │       └── cron-auth.ts          # isValidCronSecret() — timing-safe x-cron-secret
│   │
│   ├── presentation/          # [PRESENTATION LAYER] React UI
│   │   ├── components/
│   │   │   ├── registry-ui/   # Salinan primitif registry @bps (jangan disunting)
│   │   │   ├── patterns/      # Salinan pola registry @bps (jangan disunting)
│   │   │   ├── ui/            # Primitif khusus Kinara (Collapsible, FormError)
│   │   │   ├── layout/        # Komposisi AppShell registry, navigasi, pencarian global
│   │   │   ├── shared/        # StatStrip, ListTable, ClampedText, StatusBadge, PageHeader, dialog keanggotaan
│   │   │   ├── task/          # TaskTableView, TaskKanbanView, TaskGanttView
│   │   │   ├── pegawai/       # PegawaiForm, PegawaiDetail components
│   │   │   └── proyek/        # ProyekForm, ProyekDetail components
│   │   ├── hooks/             # TanStack Query hooks per domain
│   │   │   ├── use-iku.ts        # useIKUList, useIKU, useCreateIKU, dst.
│   │   │   ├── use-tim.ts
│   │   │   ├── use-kegiatan.ts
│   │   │   ├── use-aktivitas.ts
│   │   │   └── ...
│   │   └── providers/
│   │       ├── session-provider.tsx  # NextAuth SessionProvider
│   │       └── query-provider.tsx    # TanStack QueryClientProvider
│   │
│   ├── shared/                # Cross-cutting concerns
│   │   ├── validations/       # Zod schemas per domain (12 schema files)
│   │   ├── utils/             # cn(), password helpers, cache/upload helpers
│   │   ├── lib/               # API client (apiGet, apiPost, apiPatch, apiDelete)
│   │   └── constants/         # Enum → label/color mappings
│   │
│   ├── shared-kernel/         # Tiny cross-cutting primitives
│   │   └── result.ts          # Result<T,E> + Ok/Err guards + ok()/err()
│   │
│   └── types/                 # Global TypeScript type declarations
│       └── next-auth.d.ts     # Session type augmentation
│
├── tests/
│   ├── setup.ts               # Global test config, env vars
│   ├── utils/test-helpers.ts  # Factory functions & cleanup
│   ├── api/                   # Integration test files per domain
│   │   ├── tim.test.ts        # ✅ 20 tests
│   │   └── proyek.test.ts     # ✅ 24 tests
│   └── unit/
│       ├── application/policies/
│       └── core/use-cases/
│
├── docs/
│   └── architecture.md        # Detail arsitektur teknis mendalam (V2 rollout)
│
├── docker-compose.yml         # Infrastruktur production/staging saja
├── Dockerfile                 # Production container image
├── next.config.ts
├── prisma/
├── package.json
└── README.md                  # Quick start, commands, env, testing overview
```

---

## 4. Workflow

### 4.1 Authentication Flow

```
Browser → POST /api/auth/[...nextauth]
  │
  ├─ 1. NextAuth Credentials provider menerima { email, password }
  │
  ├─ 2. Validasi input dengan Zod schema (auth.validation.ts)
  │
  ├─ 3. Prisma query: User + Pegawai + UnitKerja
  │
  ├─ 4. bcryptjs.compare(password, user.password)
  │       └── Gagal → throw Error → NextAuth return null → tampil error di UI
  │
  ├─ 5. JWT callback: encode {id, email, name, pegawai, role} ke token
  │
  ├─ 6. Session cookie disimpan di browser (httpOnly)
  │
  └─ 7. Redirect → /dashboard
```

**Masuk lewat SSO Accounts** (`ACCOUNTS_SSO_ENABLED=true`): provider OIDC `accounts` memakai Authorization Code dengan PKCE, `state` dan `nonce`. Kinara memverifikasi tanda tangan ID token, lalu mencari user aktif yang `Pegawai.menaraPegawaiId`-nya sama dengan klaim `menara_id` dan berstatus `AKTIF` atau `CUTI`. Email, nama dan `sub` tidak dipakai, PrismaAdapter tidak dipasang, dan akun tidak pernah dibuat atau ditautkan; yang tidak layak kembali ke `/login?sso_error=no_access`. Login Google langsung mati. Sesi berakhir 12 jam setelah masuk walaupun terus dipakai (`ssoExpiresAt` di token, diperiksa callback `jwt` dan middleware). ID token hanya ada di cookie sesi terenkripsi.

**Pemeriksaan senyap dan keluar.** Saat SSO aktif, halaman ber-sesi tanpa sesi dialihkan ke `/login?next=…`, lalu kunjungan `/login` ke `/auth/sso/start?mode=silent` (`prompt=none`); `next` hanya menerima path internal. Sesi yang masih sah menurut database langsung ke tujuannya; cookie sesi yang ditolak database dihapus di route itu, juga saat pemeriksaan senyap tidak berjalan (proxy menitipkan alamat `/login` lewat `back`). Permintaan router Next.js ikut dialihkan dan dijawab 204, lalu diulang sebagai navigasi dokumen. Penanda `sso_probe` (60 detik) dan `logged_out`, `local`, `sso_error` atau `error` di alamat mencegah pengalihan berulang. Callback dibungkus `sso-flow.ts`: `login_required`/`interaction_required` kembali ke `/login` tanpa pesan, `access_denied` menjadi `sso_denied`, cookie `state`/PKCE yang hilang diulang satu kali, dan seluruh panggilan ke Accounts dibatasi 4 detik (`sso_unavailable`). Konteks tiap proses masuk ada di cookie `sso_ctx_<akhiran state>`, paling banyak empat.

Tombol Keluar membuka `GET /auth/sso/logout`, yang menghapus sesi Kinara lalu, untuk sesi SSO, memanggil `end-session` Accounts dan kembali ke `/login?logged_out=1`. Aplikasi lain yang sudah terbuka tetap terbuka sampai batas sesinya; ini disengaja. Saat SSO mati tujuannya tetap `/login`.

Menyalakan SSO mengakhiri semua sesi web yang terbit sebelumnya: token tanpa `authMethod` ditolak callback `jwt` dan middleware. Bearer mobile tidak terkena.

**Halaman masuk SSO-first dan akses admin darurat.** Saat SSO aktif, `/login` hanya menampilkan tombol utama *"Masuk dengan SSO BPS Kaltara"* yang membuka `/auth/sso/start?mode=tab&rid=…` di tab penuh baru (dengan cadangan di tab yang sama bila diblokir). Setelah callback selesai, tab baru mendarat di `/auth/sso/complete`, yang memeriksa sesi ke database di server sebelum mengirim `sso:done` lewat `BroadcastChannel('bps-sso-auth')` (cadangan `localStorage`), menunggu `sso:ack` ber-`requestId` sama paling lama 1 detik, lalu menutup diri. Formulir kata sandi lokal dibuka melalui *"Akses admin darurat"* (`/login?local=1`), tunduk pada `ACCOUNTS_ALLOW_PASSWORD_LOGIN` (`true` atau `emergency_only` yang menolak akun pegawai tertaut Menara di web tanpa mengubah login mobile), dan setiap keberhasilannya mencatat `emergency_local_login` ke `activity_logs` melalui `events.signIn`.

Pengguna yang sudah masuk dialihkan dari `/login` oleh `(auth)/login/layout.tsx`, yang memeriksa database, bukan oleh middleware: token pegawai yang tidak lagi layak masih terbaca di sana.

**Struktur JWT Session:**
```typescript
session.user = {
  id: string,
  email: string,
  name: string,
  role: 'SUPER_ADMIN' | 'KEPALA' | 'UMUM' | 'PEGAWAI' | 'AUDITOR',
  pegawai?: {
    id: string,
    nip: string,
    namaLengkap: string,
    jabatan: string,
    unitKerja: { id, code, name },
  },
}
```

---

### 4.2 API Request Flow (Data Processing)

```mermaid
sequenceDiagram
    participant Browser
    participant Route as /api/v1/iku POST
    participant UC as CreateIKUUseCase
    participant Repo as PrismaIKURepository
    participant DB as PostgreSQL

    Browser->>Route: POST /api/v1/iku + JWT cookie
    Route->>Route: auth() — 401 if missing session
    Route->>Route: isKepala()/isKepalaOrUmum() (role-policy) — 403 if insufficient
    Route->>Route: CreateIKUSchema.safeParse(body) — 400 if invalid
    Route->>UC: unwrap(await resolveCreateIKUUseCase().execute(data))
    UC->>Repo: codeExists(periodeId, code)
    Repo->>DB: SELECT COUNT(*) WHERE deletedAt IS NULL
    DB-->>Repo: 0
    UC->>Repo: create(dto)
    Repo->>DB: INSERT INTO iku
    DB-->>Repo: row
    Repo-->>UC: IKU entity
    UC-->>Route: Result.ok({ iku })
    Route->>Route: unwrap(result) → iku atau throw DomainError
    Route-->>Browser: 201 { success: true, data: {...} }
```

```
Client Browser
  │
  ├─ 1. React component memanggil hook (mis. useCreateIKU())
  │       └── src/presentation/hooks/use-iku.ts
  │
  ├─ 2. TanStack Query mutation → apiPost('/api/v1/iku', data)
  │       └── src/shared/lib/api-client.ts
  │
  ├─ 3. API tidak melewati proxy (src/proxy.ts hanya mengalihkan halaman saat SSO aktif)
  │
  ├─ 4. API Route Handler (src/app/api/v1/iku/route.ts)
  │       ├─ a. const session = await auth()  [auth check]
  │       ├─ b. Zod validation: CreateIKUSchema.safeParse(body)
  │       ├─ c. Role check: isKepala(session) (IKU) / isKepalaOrUmum(session) — role-policy.ts  [authorization]
  │       ├─ d. resolveCreateIKUUseCase()  [composition root — V2 pilot]
  │       └─ e. unwrap(await useCase.execute(validatedData))
  │
  ├─ 5. Use Case (src/core/use-cases/iku/CreateIKU.ts)
  │       ├─ Business validation: codeExists() → err(ConflictError) jika duplikat
  │       └─ ikuRepository.create(dto) → return Result<{iku}, DomainError>
  │
  ├─ 6. Repository (src/infrastructure/database/repositories/PrismaIKURepository.ts)
  │       ├─ prisma.iKU.create({ data: ... })
  │       └─ toDomain(result) → domain entity IKU
  │
  ├─ 7. Interface Adapter (src/interface-adapters/http/)
  │       ├─ Success → unwrap(result) + ok()/created()
  │       └─ Error  → unwrap(result) throw DomainError → mapErrorToHttp(error)
  │
  └─ 8. TanStack Query menerima response
          └── invalidateQueries(['iku']) → UI re-render otomatis
```

---

### 4.3 Page Render Flow (SSR + Client)

```
Browser navigates → /dashboard/iku
  │
  ├─ 1. Next.js App Router matches (dashboard)/iku/page.tsx
  │
  ├─ 2. (dashboard)/layout.tsx → server-side auth check via auth()
  │       └── Tidak authenticated? redirect('/login')
  │
  ├─ 3. page.tsx render (Client Component)
  │       └── const { data } = useIKUList(filters)
  │
  ├─ 4. TanStack Query cek cache
  │       ├── Cache hit → render langsung
  │       └── Cache miss → fetch /api/v1/iku?periodeId=...
  │
  └─ 5. UI render DataTable + StatusBadge + CRUD dialogs
```

---

### 4.4 Authorization Flow

```
Request masuk ke resource (mis. RK Anggota)
  │
  ├─ 1. Auth check: session = await auth()
  │       └── Tidak ada → 401 Unauthorized
  │
  ├─ 2. Role check (untuk resource organisasi) — src/application/policies/role-policy.ts:
  │       └── isKepala(session) (IKU only) / isKepalaOrUmum(session) (KEPALA + UMUM)
  │           SUPER_ADMIN lolos keduanya, dan lintas satker untuk IKU (ADR 0013)
  │
  └─ 3. Ownership/Team check (untuk resource hierarki):
          ├── evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, rkAnggotaId)
          │   ├── isOwner = pegawaiId ∈ AnggotaRKAnggota (M2M)
          │   ├── isKetua = traverse RKAnggota → Proyek → RKKetua → Tim → AnggotaTim
          │   └── allowed = isOwner || isKetua
          └── evaluateAktivitasAccessPolicy(prisma, pegawaiId, aktivitasId)
              ├── traverse Aktivitas → KegiatanRKAnggota → RKAnggota
              └── delegate to evaluateRKAnggotaAccessPolicy
```

**Matrix Akses:**

SUPER_ADMIN (ADR 0013) memegang semua hak KEPALA dan UMUM di semua satker, dan satu-satunya role yang boleh mengelola akun Super Admin. Super Admin aktif terakhir tidak bisa dihapus, dinonaktifkan, atau diganti role-nya.

| Resource | KEPALA / UMUM | Ketua Tim | Anggota Tim |
|----------|---------------|-----------|-------------|
| IKU | CRUD | — | — |
| RK Ketua | CRUD | CRUD | READ |
| Proyek | CRUD | CRUD | READ |
| RK Anggota | CRUD | CRUD (semua) | CRUD (milik sendiri) |
| Kegiatan | CRUD | CRUD (semua) | READ |
| Aktivitas | CRUD | CRUD (semua) | CRUD (milik sendiri) |

---

## 5. Database Schema

### 5.1 Entity Relationship Overview

```
User (1) ─────────── (1) Pegawai ────────────── (N) AnggotaTim ──── (N) Tim
                           │                                               │
                           │                                               │
                           ├──── UnitKerja                               IKU (N) ←── PeriodeKinerja
                           │                                               │
                           └──── proyekAsPic ─── Proyek ◄── RKKetua ◄────┘
                                                    │
                                    ┌───────────────┴──────────────────┐
                                 Kegiatan                          RKAnggota ↔ Pegawai (M2M via AnggotaRKAnggota)
                                    │                                   │
                                    └──── KegiatanRKAnggota ────────────┘
                                                    │
                                                Aktivitas
                                                    │
                                              ActivityLog ◄── User
```

### 5.2 Tabel Utama

| Tabel | Fungsi | Relasi Kunci |
|-------|--------|-------------|
| `users` | Akun login | → `pegawai` (1:1) |
| `pegawai` | Profil ASN (NIP, jabatan, golongan) | → `unit_kerja`, → `users` |
| `unit_kerja` | Satuan kerja / divisi | ← `pegawai` (1:N) |
| `periode_kinerja` | Periode tahun/bulan kinerja | → `iku` (1:N) |
| `tim` | Tim kerja | ↔ `pegawai` via `anggota_tim` |
| `anggota_tim` | Junction table Tim ↔ Pegawai | `is_ketua` flag |
| `iku` | Indikator Kinerja Utama | → `rk_ketua` |
| `rk_ketua` | Rencana Kinerja Ketua Tim | → `proyek` |
| `proyek` | Proyek pelaksanaan | → `rk_anggota`, `kegiatan` |
| `rk_anggota` | Rencana Kinerja tiap Anggota | ↔ `pegawai` via `anggota_rk_anggota` |
| `anggota_rk_anggota` | Junction table RKAnggota ↔ Pegawai | M2M penugasan |
| `kegiatan` | Sub-aktivitas dalam Proyek | → `kegiatan_rk_anggota` |
| `kegiatan_rk_anggota` | Junction table Kegiatan ↔ RKAnggota | → `aktivitas` |
| `aktivitas` | Work item operasional | leaf node hierarki |
| `activity_logs` | Audit trail semua perubahan | → `users` |

### 5.3 Hierarki Kinerja (Parent → Child)

```mermaid
graph LR
    PK["PeriodeKinerja\n(year, status)"]
    TIM["Tim\n(name, isActive)"]
    IKU["IKU\n(code, target Decimal 5.2)"]
    RKK["RKKetua\n(code, status RKStatus)"]
    PRY["Proyek\n(code, status, startDate, endDate)"]
    KGT["Kegiatan\n(code, name, startDate, endDate)"]
    RKA["RKAnggota\n(code, status)"]
    ARKA["AnggotaRKAnggota\n(M2M Pegawai)"]
    KRKA["KegiatanRKAnggota\n(M2M join)"]
    AKT["Aktivitas\n(code, status, dueDate, completedAt)"]

    PK -->|"1:N"| IKU
    TIM -.->|optional| IKU
    IKU -->|"1:N"| RKK
    TIM -->|"1:N"| RKK
    RKK -->|"1:N"| PRY
    PRY -->|"1:N"| KGT
    PRY -->|"1:N"| RKA
    RKA -->|"M2M"| ARKA
    KGT -->|"M2M"| KRKA
    RKA -->|"M2M"| KRKA
    KRKA -->|"1:N"| AKT
```

```
PeriodeKinerja
  └── IKU  (target: Decimal 0–100%)
        └── RKKetua  (status: DRAFT→DIAJUKAN→DISETUJUI→FINAL)
              └── Proyek  (status: DRAFT→BERJALAN→SELESAI→DIBATALKAN)
                    ├── Kegiatan
                    └── RKAnggota  (status: DRAFT→DIAJUKAN→DISETUJUI→FINAL)
                         ↔ Pegawai (M2M via AnggotaRKAnggota)
                              └── KegiatanRKAnggota  (M2M Kegiatan ↔ RKAnggota)
                                    └── Aktivitas  (status: TODO→IN_PROGRESS→DONE→BLOCKED)
```

### 5.4 Enum Penting

| Enum | Nilai |
|------|-------|
| `OrganizationRole` | SUPER_ADMIN, KEPALA, UMUM, PEGAWAI, AUDITOR (Ketua Tim dari `AnggotaTim.isKetua`, ADR 0010) |
| `JenisJabatan` | JPT, ADMINISTRATOR, PENGAWAS, PELAKSANA, FUNGSIONAL |
| `StatusPegawai` | AKTIF, CUTI, PENSIUN, PINDAH, NON_AKTIF |
| `RKStatus` | DRAFT, DIAJUKAN, DISETUJUI, REVISI, FINAL |
| `StatusProyek` | DRAFT, BERJALAN, SELESAI, DIBATALKAN |
| `StatusAktivitas` | TODO, IN_PROGRESS, DONE, BLOCKED |
| `JenisAktivitas` | LAPORAN, PRESENTASI, RAPAT_KOORDINASI, DOKUMEN_ADMINISTRASI, PENGAWASAN_LAPANGAN |
| `SatuanTarget` | DOKUMEN, KEGIATAN, LAPORAN, ORANG |
| `PeriodeStatus` | DRAFT, AKTIF, PENILAIAN, SELESAI, LOCKED |

### 5.5 Konvensi Database

| Konvensi | Detail |
|----------|--------|
| **Primary Key** | UUID (`@default(uuid())`) di semua tabel |
| **Soft Delete** | `deleted_at TIMESTAMP NULL` — data tidak pernah dihapus fisik |
| **Unique Constraint** | Mayoritas unique constraint menyertakan `deleted_at` untuk allow re-create setelah soft delete |
| **Sort Order** | `sort_order FLOAT DEFAULT 65535` — siap untuk fractional indexing |
| **Audit Fields** | `created_at`, `updated_at` di semua tabel; `created_by_id` di tabel master |
| **Self-referential** | `pegawai.atasan_id → pegawai.id` (hierarki atasan-bawahan) |


### 5.6 Master Data, Bahan Library, dan Integrasi KIPAPP

#### Master data

| Model | Peran | API |
|-------|-------|-----|
| `Wilayah` | Hierarki PROVINSI / KABUPATEN / KOTA (multi-wilayah) | CRUD `/api/v1/wilayah` |
| `Jabatan` | Referensi jabatan KIPAPP + `Pegawai.jabatanId` | CRUD `/api/v1/jabatan` |
| `Bahan` | Library materi per `UnitKerja` | CRUD `/api/v1/bahan` |

Mutasi Wilayah/Jabatan dibatasi **KEPALA**, **UMUM**, dan **SUPER_ADMIN**. Seed awal: Kaltara + mapping jabatan KIPAPP.

#### Bahan library

- Satu `Bahan` milik satu `UnitKerja`; dapat dilampirkan ke banyak **Proyek** (`proyek_bahan`) dan **Kegiatan** (`kegiatan_bahan`).
- Aktivitas tidak memiliki Bahan langsung.
- UI: `/bahan`, tab Bahan di detail proyek, tab Bahan di edit kegiatan.

#### KIPAPP ingest (Plan A — manual)

Staging ringan: `kipapp_raw_payload` + `kipapp_import_batch`. Pipeline:

1. `POST /api/v1/integrations/kipapp/import` — terima JSON, simpan raw, transform.
2. Scope `tim_matriks` → Wilayah, UnitKerja, Tim, Pegawai, IKU, RKKetua, …
3. Scope `proyek` → Proyek, ProyekPIC, RKAnggota, Kegiatan, …
   Scope `rk_proyek` juga didukung.
4. `POST .../raw-payloads/[id]/reprocess` — replay transform tanpa duplikasi entity (idempotensi hash). Ditolak 409 bila tim yang sama sudah punya impor lebih baru, supaya data lama tidak menimpa yang baru.

Anggota tim/proyek yang belum terdaftar di Kinara dilewati dan dilaporkan (`PEGAWAI_UNRESOLVED`, status `PARTIAL`); tim, proyek, dan anggota lain tetap masuk. RK milik orang itu gagal sampai ia terdaftar dan impor diulang. Bila tidak ada anggota yang dikenali atau ada baris tanpa NIP valid, impor tidak mengakhiri keanggotaan siapa pun di tim itu. Pegawai terhapus yang ID KIPAPP-nya masih tertaut tetap menggagalkan entri.

#### Sinkron SKP milik sendiri

Jalur terpisah dari ingest di atas, tanpa staging. Halaman `/skp` meminta ekstensi mengambil SKP triwulan, RK, dan IKI milik akun KIPAPP yang login, lalu `POST /api/v1/integrations/kipapp/skp` menyimpannya dalam satu transaksi dengan advisory lock per pegawai. `GET` di path yang sama membaca SKP milik sendiri per tahun (`?tahun=`). Kepala, Bagian Umum, dan Super Admin membaca SKP pegawai lewat tab SKP di `/pegawai/[id]` (`GET /api/v1/pegawai/[id]/skp`). Semuanya ditolak (403) bila `KIPAPP_SKP_SYNC` tidak membuka akun pemilik SKP itu. Batas tulis dan alasannya ada di [ADR 0015](decisions/0015-sinkron-skp-milik-sendiri.md).

#### Kirim Pelaksanaan

Web memegang alurnya (`kipapp-kirim-flow.ts`), ekstensi yang menulis ke KIPAPP, dan server hanya menyusun rencana serta mencatat resi:

1. `POST .../kipapp/kirim/prepare` mengembalikan rencana per triwulan dan alasan bila belum bisa dikirim.
2. Web membaca daftar Pelaksanaan lewat ekstensi, menampilkan peringatan, lalu menyimpan satu per satu.
3. `POST .../kipapp/kirim/receipt` mencatat hasil tiap triwulan; `DELETE .../receipt/[id]` menutup resi setelah Pelaksanaannya dihapus di KIPAPP.

Isian kirim (`PATCH /aktivitas/[id]/isian-kirim`) dan pilihan RK SKP (`GET`/`PATCH /aktivitas/[id]/rk-skp`) selalu milik pemanggil. RK Tambahan dan IKI dibuat ekstensi langsung di KIPAPP, lalu Sinkron SKP dijalankan. Semuanya ditolak (403) bila `KIPAPP_KIRIM` dan `KIPAPP_SKP_SYNC` tidak membuka akun itu. Aturannya ada di [ADR 0016](decisions/0016-kirim-pelaksanaan-tanpa-ketua.md).

#### Aktivitas dual-path (M3)

`Aktivitas` biasanya punya `rkAnggotaId`; sejak M2 boleh null (belum tertaut, dimiliki `pegawaiId`, tanpa `kegiatanId`/`siklusId`). `kegiatanId` opsional. Jika `kegiatanId` terisi, use case memvalidasi `Kegiatan.proyekId === RKAnggota.proyekId` (gagal → error validasi). Tabel `kegiatan_rk_anggota` dihapus; relasi Kegiatan↔RKAnggota **derived** dari baris `aktivitas`. `GET /api/v1/kegiatan/[id]/rk-anggota` mengembalikan semua RK proyek dengan `aktivitasCount` untuk kegiatan itu; edit di `/kegiatan` hanya menampilkan yang lebih dari 0, tanpa pilihan. `POST` dan `DELETE` di path itu tidak menyimpan apa pun.

#### Proyek multi-PIC

`Proyek.picId` diganti `proyek_pic` (many-to-many + flag `isPrimary`). API proyek memetakan field `pic` dari PIC primary untuk kompatibilitas UI lama. Bila KIPAPP punya beberapa admin per proyek, impor mempertahankan PIC utama yang masih admin; selain itu admin pertama menurut urutan KIPAPP. Bila KIPAPP tidak menunjuk admin, PIC utama di Kinara tidak diubah.

### 5.7 Future work

| Item | Rencana | Referensi |
|------|---------|-----------|
| Admin UI KIPAPP | Upload JSON, daftar batch, replay | `docs/plan/2026-05-22-kipapp-structural-integration.md` Task 8 |
| Sync mechanism | `KipappHttpClient`, auth, scheduler di atas pipeline ingest | `docs/plan/2026-05-22-kipapp-sync-mechanism.md` |
| Halaman `/wilayah`, `/jabatan` | CRUD UI admin (API sudah ada) | Plan A §11 acceptance |
| Cleanup `KegiatanRKAnggota` | Hapus entity/hook compat setelah UI migrasi ke derived join | Lihat penjelasan di PR / chat |

---

## 6. Domain Module Pattern

Setiap domain baru wajib mengikuti urutan berikut:

```
1. src/core/entities/<Entity>.ts
   └── private props, constructor validation, getters, update(), softDelete(), toJSON()

2. src/core/repositories/I<Entity>Repository.ts
   └── Interface + CreateDTO + UpdateDTO + Filters type

3. src/core/use-cases/<domain>/
   └── Create, Get, List, Update, Delete — masing-masing satu file/class

4. src/shared/validations/<domain>.validation.ts
   └── Zod: Create*Schema, Update*Schema, *FilterSchema

5. src/infrastructure/database/repositories/Prisma<Entity>Repository.ts
   └── implements interface, private toDomain(), soft delete filter

6. src/application/composition/<domain>.ts
   └── resolve*UseCase() factory functions (Composition Root)

7. src/app/api/v1/<domain>/route.ts
   └── GET (list + pagination) + POST (create) via withErrorMapping()

8. src/app/api/v1/<domain>/[id]/route.ts
   └── GET (detail) + PATCH (update) + DELETE (soft delete)

9. src/presentation/hooks/use-<domain>.ts
   └── useList, useDetail, useCreate, useUpdate, useDelete (React Query)

10. src/app/(dashboard)/<domain>/page.tsx
    └── DataTable + CRUD dialogs + filters
```

---

## 7. Infrastructure Services

### Docker Compose production/staging

```yaml
services:
  postgres:   # PostgreSQL 16 Alpine pada network internal deployment
  redis:      # Redis 7 Alpine pada network internal deployment
```

Development dan test memakai PostgreSQL 16 yang berjalan langsung pada host.

### Environment Variables

| Variable | Deskripsi | Contoh |
|----------|-----------|--------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/kinara?schema=public` |
| `NEXTAUTH_SECRET` | JWT signing secret (min 32 char) | `openssl rand -base64 32` |
| `NEXTAUTH_URL` | Base URL aplikasi | `http://localhost:3000` |
| `ACCOUNTS_SSO_ENABLED`, `ACCOUNTS_URL`, `ACCOUNTS_CLIENT_ID`, `ACCOUNTS_CLIENT_SECRET`, `ACCOUNTS_ALLOW_PASSWORD_LOGIN` | Masuk SSO Accounts dan kebijakan kata sandi darurat (`true` \| `emergency_only`) | `https://<host-accounts>` |
| `CRON_SECRET` | Secret header `x-cron-secret` untuk `/api/v1/cron/*` (wajib di production) | `openssl rand -hex 32` |
| `NEW_REMINDER_BASE_URL`, `NEW_REMINDER_API_KEY`, `NEW_REMINDER_WEBHOOK_SECRET` | WhatsApp lewat new-reminder (opsional; mati bila salah satu kosong) | `https://<host-new-reminder>` |
| `REDIS_URL` | Redis connection (opsional) | `redis://localhost:6379/0` |
| `UPLOAD_DIR` | Direktori upload file | `./uploads` |
| `NODE_ENV` | Environment mode | `development` / `production` |

---

## 8. Status Implementasi Incremental V2

Evolusi arsitektur V2 sudah berjalan bertahap. Status saat ini:

| Komponen | Status | Lokasi |
|----------|--------|--------|
| Typed error hierarchy | ✅ Done | `src/application/errors/` |
| HTTP error mapper | ✅ Done | `src/interface-adapters/http/map-error-to-http.ts` |
| Response helpers | ✅ Done | `src/interface-adapters/http/api-response.ts` |
| Composition root `iku` | ✅ Pilot | `src/application/composition/iku.ts` |
| Composition root `tim` | ✅ Pilot | `src/application/composition/tim.ts` |
| Composition root `kegiatan` | ✅ Pilot | `src/application/composition/kegiatan.ts` |
| Policy `access-rk-anggota` | ✅ Done | `src/application/policies/access-rk-anggota-policy.ts` |
| Policy `access-aktivitas` | ✅ Done | `src/application/policies/access-aktivitas-policy.ts` |
| Policy helper `team-membership` | ✅ Done | `src/application/policies/team-membership.ts` |
| HTTP session helper | ✅ Done | `src/interface-adapters/http/session.ts` |
| HTTP `unwrap` helper | ✅ Done | `src/interface-adapters/http/unwrap.ts` |
| Result<T,E> primitive | ✅ Done | `src/shared-kernel/result.ts` |
| Domain `iku`, `tim` routes refactored | ✅ Pilot | thin handlers, no direct `new Repository()` |
| Domain `kegiatan`, `aktivitas` | ✅ Done | new architecture, full V2 pattern |
| `wilayah`, `jabatan`, `bahan`, KIPAPP ingest | ✅ Done | CRUD master + import manual |
| `pegawai`, `proyek`, `rk-ketua`, `rk-anggota`, `unit-kerja`, `tim/anggota` | ✅ Done | composition root + `withErrorMapping`, no direct `new Repository()` |
| Sisa domain (non-pilot) | ✅ Done | Seluruh route `api/v1` memakai pola V2 |
| Domain `siklus-penugasan`, `penugasan-target`, `laporan-bulanan` | ✅ Done | composition root + `withErrorMapping`; cron open/close inject repo (laporan masih terima PrismaClient opsional untuk builder) |
| Domain `notification` (full stack) | ✅ Done | entity + repo + use-case (List / MarkAll / MarkOne) + `INotificationPort` |
| Read-model use-cases | ✅ Done | `GetDashboardMetrics`, `GlobalSearch`, `GetRencanaKinerjaHierarchy` + `withApiTelemetry` + `cacheAside` + `mapErrorToHttp` |
| Policy `role-policy` (`isKepala`, `isKepalaOrUmum`, …) | ✅ Done | `src/application/policies/role-policy.ts` (gantikan `hasAdminRole`) |
| Policy `access-kegiatan`, `access-siklus`, `unit-scope` | ✅ Done | `src/application/policies/` |
| Infra list-scope builders | ✅ Done | `*-list-scope.ts` (proyek/rk-anggota/rk-ketua/aktivitas/pegawai/kegiatan/tim) |
| Cron auth timing-safe `cron-auth` | ✅ Done | `isValidCronSecret` / `crypto.timingSafeEqual`; API tidak melewati proxy |

> [!NOTE]
> **Fase 3 konformansi route ~90%** — mayoritas route `api/v1` memakai composition + `withErrorMapping` + `unwrap`. Outlier yang masih ada: upload FS, sebagian KIPAPP raw prisma di batches, dan `CloseSiklus`/`GenerateLaporan` yang masih menerima PrismaClient untuk builder snapshot. Soft-delete uniqueness aktif memakai **partial unique index** (`WHERE deleted_at IS NULL`) — jangan andalkan `@@unique([..., deletedAt])` (NULL tidak collides di PostgreSQL).

### 8.1 Read-model (agregat read-only)

Route agregat read-only — `dashboard/metrics`, `search`, `rencana-kinerja` — tidak ikut pola CRUD `withErrorMapping`. Query nested/aggregate dipindah ke repository read-method atau use-case agregat read-only (`GetDashboardMetrics`, `GlobalSearch`, `GetRencanaKinerjaHierarchy`); route tetap dibungkus `withApiTelemetry` (Server-Timing + cache status) dan `cacheAside(key, ttlSeconds)`. Shape respons `{ success, data, … }` dijaga identik.

### 8.2 Cron penugasan

4 endpoint terjadwal: `POST /api/v1/cron/penugasan/{open-cycles, close-cycles, release-scheduled, auto-assess}`. Autentikasi **bukan** via session melainkan header `x-cron-secret`, dibandingkan **constant-time** dengan `isValidCronSecret()` (`crypto.timingSafeEqual`) di `src/interface-adapters/http/cron-auth.ts`. Gagal/tanpa secret → `401 Unauthorized` (fail-closed).

### 8.3 WhatsApp lewat new-reminder

Repository mencatat pesan ke `whatsapp_messages` dalam transaksi peristiwanya (`recordWhatsappMessages`); `SendWhatsappMessages` mengirimnya sesudah respons (`after()`) dan lewat cron `notifikasi/whatsapp`. Callback `/api/webhook/new-reminder` berada di luar session gate dan memeriksa HMAC atas body mentah. Aturan peristiwa dan batasnya ada di [ADR 0014](decisions/0014-notifikasi-whatsapp-lewat-new-reminder.md).

---

## 9. API Response Format

### Success

```json
{ "success": true, "data": [ ... ], "total": 42 }
```

### Error (V2 Typed)

```json
{ "error": "IKU code already exists", "code": "CONFLICT", "details": null }
```

### HTTP Status Mapping

| AppError Code | HTTP Status |
|---------------|-------------|
| `VALIDATION_ERROR` | 400 |
| `AUTHORIZATION_ERROR` | 403 |
| `NOT_FOUND` | 404 |
| `CONFLICT` | 409 |
| `APPLICATION_ERROR` | 500 |

---

## 10. Testing

**Total saat ini: ✅ 330 test pass** (naik dari 208 — Fase 4).

```
tests/
├── setup.ts               # Global: env vars, mock Prisma context
├── utils/test-helpers.ts  # createTestHierarchy(), cleanupTestData()
├── api/
│   ├── tim.test.ts            # Tim CRUD + Anggota
│   ├── proyek.test.ts         # Proyek CRUD + Workflow
│   └── iku-cascade.test.ts    # IKU multi-unit cascade (Turunkan/Terima/Revisi)
└── unit/
    ├── application/policies/
    │   ├── role-policy.test.ts            # isKepala, isKepalaOrUmum, getScopedTimFilters (36 case)
    │   └── access-rk-anggota-policy.test.ts
    ├── penugasan-target/                  # 6 use-case (Create/List/Approve/Reject/Terima/AjukanRevisi)
    ├── notification/                      # List / MarkAll / MarkOne (urutan guard 404→403)
    ├── search/global-search.test.ts
    ├── rencana-kinerja/get-rencana-kinerja-hierarchy.test.ts
    ├── dashboard/get-dashboard-metrics.test.ts   # kalkulasi nyata + fallback
    ├── aktivitas/auto-assess-siklus.test.ts      # computeAutoScore matriks
    ├── siklus-penugasan/                  # close / release / due-cycles / dates
    ├── infrastructure/list-scope.test.ts  # ekuivalensi builder scope per peran
    ├── core/use-cases/
    │   ├── iku-result-contract.test.ts
    │   └── tim-result-contract.test.ts
    └── interface-adapters/
```

**Strategi**: kombinasi unit test murni (use-case + policy dengan repo/prisma di-mock via `vi.fn()`, kembalikan `Result`) dan integration test ke database test (`kinara_test`) menggunakan Prisma nyata.

```bash
bun run test                        # semua test
bun run test -- tests/api/iku.test.ts # satu domain
bun run test:coverage               # dengan coverage report
```

---

*Terakhir diperbarui: Juni 2026 | Versi arsitektur: Incremental V2 — Fase 1-4 selesai, Fase 6 berjalan*
