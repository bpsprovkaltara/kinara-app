# CLAUDE.md - Development Guide

Panduan untuk AI assistant (Claude, Windsurf, Cursor, dll) dan developer yang bekerja dengan codebase ini. **Cheat sheet operasional lengkap** ada di `**GUIDE.md`** (setup lokal, perintah, testing Vitest, uji manual).

## Dokumentasi arsitektur (sumber tunggal)

Narasi arsitektur lengkap — layer, alur request, authorization, model data, dan status **Incremental V2** — ada di **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)**. Perbarui file itu bila pola arsitektur berubah secara menyeluruh; bagian **Architecture** di bawah ini hanya ringkasan cepat untuk konteks kerja sehari-hari.

## GUIDE.md — menjaga dokumen mutakhir

- `**GUIDE.md**` adalah satu tempat untuk perintah CLI, alur setup, pola testing, dan prosedur uji yang dipakai berulang saat pengembangan.
- Setiap kali ada **perintah baru** di `package.json`, **alur setup berubah**, **pola tes baru**, atau **tata cara uji fitur** yang berguna bagi developer lain: **perbarui `GUIDE.md`** dalam PR yang sama bila memungkinkan, atau segera setelahnya.
- Tambahkan ke bagian yang sudah ada jika masih relevan; buat subsection baru jika topiknya baru. Hindari duplikasi panjang dengan `CLAUDE.md` — di sini fokus arsitektur dan konvensi; detail langkah ada di `GUIDE.md`.

## Quick Start Commands

```bash
# Development
npm run dev              # Start dev server (port 3000)
npm run build            # Production build
npm run start            # Start production server
npm run lint             # ESLint check
npm run type-check       # TypeScript type checking

# Testing
npm test                 # Run Vitest tests
npm run test:ui          # Vitest with browser UI

# Database (requires: docker-compose up -d)
npm run db:generate      # Generate Prisma client (REQUIRED after schema changes)
npm run db:migrate       # Run migrations interactively
npm run db:push          # Push schema without migration
npm run db:seed          # Seed with sample data (tsx prisma/seed.ts)
npm run db:studio        # Prisma Studio GUI on port 5555
```

## Architecture

Clean Architecture dengan pemisahan layer yang ketat. Dependency mengalir ke dalam: App → Infrastructure → Core. Detail diagram, tabel route, dan evolusi V2: **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)**.

- `**src/core/**` — Domain layer. Framework-agnostic. Berisi entity dengan business logic, repository interface (kontrak), dan use case. Tanpa dependency eksternal.
- `**src/infrastructure/**` — Implementasi interface core. Prisma repositories, NextAuth v5 config, auth middleware.
- `**src/app/**` — Next.js 15 App Router. Pages, layouts, API routes (`api/v1/`). Thin controller yang mendelegasikan ke use case.
- `**src/presentation/**` — Komponen UI reusable (shadcn/ui + custom), React hooks (TanStack Query), dan providers (session, query).
- `**src/shared/**` — Utility (`cn.ts`, `password.ts`), Zod validation schema, constants, dan API client.
- `**src/types/**` — TypeScript declaration files (next-auth type augmentation).

### Incremental V2 (active)

Selain struktur utama di atas, codebase sudah mengadopsi boundary tambahan secara bertahap:

- `**src/application/**`
  - `composition/` untuk dependency wiring seluruh domain (semua route `api/v1` resolve use case dari sini)
  - `errors/` re-export error domain dari `core/errors/domain-error.ts` (`ValidationError`, `AuthorizationError`, dst. — hierarki aslinya hidup di core agar use case boleh melemparnya)
  - `policies/` untuk authorization policy lintas hierarki resource (`access-*`, `team-membership.ts`)
- `**src/interface-adapters/http/**`
  - centralized HTTP error mapper (`map-error-to-http.ts`)
  - route wrapper (`with-error-mapping.ts`)
  - response helper (`api-response.ts`)
  - session helper (`session.ts`) untuk `getPegawaiIdFromSession()` / `requirePegawaiId()`
  - `unwrap.ts` untuk menerjemahkan `Result` use case menjadi throw `DomainError` di boundary HTTP
- `**src/shared-kernel/**`
  - primitive lintas domain (`Result`, `ok`, `err`, `isOk`, `isErr`)

Aturan implementasi route baru (wajib untuk endpoint baru / refactor):

1. auth check
2. validasi input (Zod)
3. resolve use case via composition root
4. eksekusi use case dan `unwrap(await useCase.execute(...))`
5. map response/error via adapter helper (`withErrorMapping` + `mapErrorToHttp`; hindari try/catch manual berulang)

### Key Patterns

- **Repository Pattern**: `src/core/repositories/` mendefinisikan interface (e.g., `IIKURepository`, `ITimRepository`), `src/infrastructure/database/repositories/` mengimplementasikannya dengan Prisma.
- **Use Case Pattern**: Setiap operasi bisnis adalah class di `src/core/use-cases/<domain>/` dengan constructor-injected repository dependency (e.g., `CreateIKUUseCase`, `ListRKKetua`).
- **Immutable Entities**: Entity class menggunakan private props, getter, dan method `update()` / `softDelete()` yang mengembalikan instance baru.
- **Soft Delete**: Semua entity menggunakan field `deletedAt` — filter `deletedAt: null` di semua query.
- **Prisma Singleton**: `src/infrastructure/database/prisma/client.ts` — selalu import dari sini, JANGAN buat instance baru.
- **Zod Validation**: Semua input API divalidasi via schema di `src/shared/validations/`.
- **API Client**: `src/shared/lib/api-client.ts` menyediakan typed fetch wrapper (`apiGet`, `apiPost`, `apiPatch`, `apiDelete`) untuk panggilan ke `/api/v1/`*.
- **React Query Hooks**: `src/presentation/hooks/use-<domain>.ts` membungkus API client dengan TanStack Query untuk data fetching dan mutations.
- **Result Use Case**: Use case mengembalikan `Promise<Result<T, DomainError>>`; kegagalan terduga tidak di-throw dari core, tetapi dikembalikan dengan `err(new DomainErrorSubclass(...))`.
- **Authorization Policy**: Route memanggil policy di `src/application/policies/` dan helper session di `src/interface-adapters/http/session.ts`; tidak ada helper otorisasi di `src/shared/utils/`.

```
src/
├── core/                 # Domain layer (framework-agnostic)
│   ├── entities/        # Domain models with business logic
│   ├── repositories/    # Repository interfaces (contracts)
│   └── use-cases/       # Business operations (CRUD + custom)
├── infrastructure/      # External dependencies
│   ├── database/        # Prisma repositories, migrations
│   ├── auth/           # NextAuth v5 configuration
│   └── storage/        # File storage (future)
├── app/                 # Next.js 15 App Router
│   ├── api/v1/         # REST API endpoints
│   ├── (dashboard)/    # Protected routes
│   └── layout.tsx      # Root layout
├── presentation/        # Reusable UI layer
│   ├── components/     # React components
│   └── hooks/          # React hooks (data fetching)
└── shared/             # Shared utilities
    ├── validations/    # Zod schemas
    ├── utils/          # Helper functions
    ├── lib/            # Libraries (api-client, etc)
    └── constants/      # Constants
```

## Key Architectural Patterns

### 1. Repository Pattern

- **Interfaces**: `src/core/repositories/I<Entity>Repository.ts`
  - Define contracts for data access
  - Include DTOs and filter types
- **Implementation**: `src/infrastructure/database/repositories/Prisma<Entity>Repository.ts`
  - Prisma-based implementations
  - Handle soft deletes via `deletedAt` field

### 2. Use Case Pattern

- **Location**: `src/core/use-cases/<domain>/<Operation>.ts`
- **Structure**: Class with constructor-injected dependencies
- **Operations**: Create, Get, List, Update, Delete
- **Example**: `CreateTim`, `ListIKU`, `UpdateRKAnggota`

### 3. API Endpoints

- **Base Path**: `/api/v1/`
- **Pattern**: 
  - `GET/POST /resource` — list & create
  - `GET/PATCH/DELETE /resource/[id]` — detail operations
- **Validation**: Zod schemas in `src/shared/validations/`
- **Authentication**: NextAuth session required

### 4. Data Access

- **Prisma Client**: Always import from `src/infrastructure/database/prisma/client.ts`
- **Soft Deletes**: Filter `deletedAt IS NULL` in queries
- **Transactions**: Use Prisma `$transaction()` for multi-step operations

## Path Aliases

```json
{
  "@/*": "src/*",
  "@/core/*": "src/core/*",
  "@/infrastructure/*": "src/infrastructure/*",
  "@/presentation/*": "src/presentation/*",
  "@/shared/*": "src/shared/*"
}
```

## Tech Stack

- **Framework**: Next.js 15 (App Router) + React 19
- **Language**: TypeScript 5.x (strict mode)
- **Database**: PostgreSQL 16 + Prisma 6 (UUID primary keys)
- **Cache**: Redis 7 (via Docker, belum dipakai aktif di kode)
- **Auth**: NextAuth v5 beta (JWT sessions, Credentials provider, bcryptjs)
- **Styling**: Tailwind CSS 3 + shadcn/ui (Radix UI primitives)
- **Forms**: React Hook Form + Zod
- **Data Fetching**: TanStack React Query v5
- **Table**: TanStack React Table v8
- **Charts**: Recharts v3
- **Icons**: Lucide React
- **Font**: Geist Sans
- **Testing**: Vitest + V8 coverage

## Database

Schema di `prisma/schema.prisma` (534 baris). UUID primary keys. Run `npm run db:generate` setelah setiap perubahan schema.

### Core Enums


| Enum               | Values                                              |
| ------------------ | --------------------------------------------------- |
| `OrganizationRole` | PPK, ADMIN_HR, ATASAN, PEGAWAI, AUDITOR             |
| `PeriodeStatus`    | DRAFT, AKTIF, PENILAIAN, SELESAI, LOCKED            |
| `RKStatus`         | DRAFT, DIAJUKAN, DISETUJUI, REVISI, FINAL           |
| `StatusProyek`     | DRAFT, BERJALAN, SELESAI, DIBATALKAN                |
| `StatusAktivitas`  | TODO, IN_PROGRESS, DONE, BLOCKED                    |
| `JenisJabatan`     | JPT, ADMINISTRATOR, PENGAWAS, PELAKSANA, FUNGSIONAL |
| `JenisPeriode`     | TAHUNAN, BULANAN                                    |
| `StatusPegawai`    | AKTIF, CUTI, PENSIUN, PINDAH, NON_AKTIF             |
| `JenisSiklus`      | MINGGUAN, BULANAN                                   |
| `StatusSiklus`     | DRAFT, DIRILIS, BERJALAN, DITUTUP                   |


### Performance Management Hierarchy

Struktur penugasan kinerja mengikuti hierarki berikut:

```
PeriodeKinerja
 └── IKU (Tim mengampu 1+ IKU; Tim hanya bisa dibentuk setelah IKU ada)
      └── Tim (1 ketua + banyak AnggotaTim; ketua otomatis jadi AnggotaTim)
           └── RKKetua
                └── Proyek
                     ├── Kegiatan
                     └── RKAnggota (M2M ke Pegawai via AnggotaRKAnggota)
                          └── KegiatanRKAnggota (M2M Kegiatan ↔ RKAnggota)
                               └── Aktivitas (was TaskItem; per kombinasi RKA × Kegiatan)
```

### Key Models


| Model              | Purpose                 | Key Fields                              |
| ------------------ | ----------------------- | --------------------------------------- |
| **Organization**   | Organizational unit     | name, slug, timezone                    |
| **UnitKerja**      | Hierarchical department | code, name, level, kepalaId             |
| **Pegawai**        | Employee profile        | nip, namaLengkap, jabatan, jenisJabatan |
| **PeriodeKinerja** | Performance period      | year, status, isActive                  |
| **Tim**            | Team/Group              | name, isActive                          |
| **AnggotaTim**     | Team membership (M2M)   | timId, pegawaiId, isKetua               |
| **IKU**            | Performance indicator   | code, name, target, periodeId           |
| **RKKetua**        | Team lead plan          | code, name, status, ikuId               |
| **Proyek**         | Project                 | code, name, status, rkKetuaId, picId    |
| **RKAnggota**      | Member plan (M2M ke Pegawai) | code, name, status, proyekId       |
| **AnggotaRKAnggota** | M2M Pegawai per RKAnggota | rkAnggotaId, pegawaiId               |
| **Kegiatan**       | Sub-aktivitas Proyek    | code, name, proyekId                    |
| **KegiatanRKAnggota** | M2M join Kegiatan ↔ RKAnggota | kegiatanId, rkAnggotaId        |
| **Aktivitas**      | Work item               | code, name, status, kegiatanRKAnggotaId |
| **SiklusPenugasan** | Siklus penugasan periodik | jenis (MINGGUAN/BULANAN), status, startDate, endDate, scheduledReleaseAt |


### Authorization Rules


| Model              | Table                | Parent                             | Key Fields                                                   |
| ------------------ | -------------------- | ---------------------------------- | ------------------------------------------------------------ |
| User               | users                | —                                  | email, password (bcrypt), name, isActive                     |
| Organization       | organizations        | —                                  | name, slug, timezone                                         |
| OrganizationMember | organization_members | Organization, User                 | role (OrganizationRole), isActive                            |
| UnitKerja          | unit_kerja           | Organization                       | code, name, level, kepalaId, parentId (self-ref)             |
| Pegawai            | pegawai              | User, Organization, UnitKerja      | nip, namaLengkap, jabatan, jenisJabatan, atasanId (self-ref) |
| PeriodeKinerja     | periode_kinerja      | Organization                       | year, jenis, status, isActive                                |
| Tim                | tim                  | Organization                       | name, isActive                                               |
| AnggotaTim         | anggota_tim          | Tim, Pegawai                       | isKetua (many-to-many join)                                  |
| IKU                | iku                  | Organization, PeriodeKinerja, Tim? | code, name, target (Decimal 5,2), timId (optional)           |
| RKKetua            | rk_ketua             | IKU, Tim                           | code, name, status (RKStatus)                                |
| Proyek             | proyek               | RKKetua, Pegawai(PIC)              | code, name, status (StatusProyek), startDate, endDate        |
| RKAnggota          | rk_anggota           | Proyek, Pegawai                    | code, name, status (RKStatus)                                |
| AnggotaRKAnggota   | anggota_rk_anggota   | RKAnggota, Pegawai                 | rkAnggotaId, pegawaiId (M2M)                                 |
| Kegiatan           | kegiatan             | Proyek                             | code, name, startDate, endDate                                |
| KegiatanRKAnggota  | kegiatan_rk_anggota  | Kegiatan, RKAnggota                | kegiatanId, rkAnggotaId (M2M join)                            |
| Aktivitas          | aktivitas            | KegiatanRKAnggota                  | code, name, status (StatusAktivitas), dueDate, completedAt    |
| ActivityLog        | activity_logs        | Organization, User                 | entityType, entityId, verb, field, oldValue, newValue, epoch |


## API Endpoints Reference

- **IKU**: Hanya PPK/ADMIN_HR (CRUD) — dicek via `hasAdminRole()` di route handler
- **RK Ketua & Proyek**: Ketua Tim (CRUD), Anggota Tim (READ only)
- **RK Anggota s.d. Aktivitas**: Ketua Tim (CRUD semua anggota), Anggota Tim (CRUD milik sendiri)
- Authorization policy di `src/application/policies/`: `evaluateRKAnggotaAccessPolicy()`, `evaluateAktivitasAccessPolicy()`, `evaluateProyekAccessPolicy()`, `team-membership.ts` — traverse hierarki ke atas untuk cek `allowed` + `context.isOwner/isKetua`

### IKU (Performance Indicators)

```
GET    /api/v1/iku                    # List IKU
POST   /api/v1/iku                    # Create IKU
GET    /api/v1/iku/[id]               # Get IKU detail
PATCH  /api/v1/iku/[id]               # Update IKU
DELETE /api/v1/iku/[id]               # Delete IKU
```

Semua endpoint memerlukan authentication via NextAuth session. Base path: `/api/v1/`.


| Resource      | List/Create                    | Detail                               | Extra                                                                |
| ------------- | ------------------------------ | ------------------------------------ | -------------------------------------------------------------------- |
| Tim           | `GET/POST /tim`                | `GET/PATCH/DELETE /tim/[id]`         | `GET/POST /tim/[id]/anggota`, `DELETE /tim/[id]/anggota/[anggotaId]` |
| IKU           | `GET/POST /iku`                | `GET/PATCH/DELETE /iku/[id]`         | —                                                                    |
| RK Ketua      | `GET/POST /rk-ketua`           | `GET/PATCH/DELETE /rk-ketua/[id]`    | —                                                                    |
| Proyek        | `GET/POST /proyek`             | `GET/PATCH/DELETE /proyek/[id]`      | —                                                                    |
| RK Anggota    | `GET/POST /rk-anggota`         | `GET/PATCH/DELETE /rk-anggota/[id]`  | —                                                                    |
| IKI Anggota   | `GET/POST /iki-anggota`        | `GET/PATCH/DELETE /iki-anggota/[id]` | —                                                                    |
| Kegiatan      | `GET/POST /kegiatan`           | `GET/PATCH/DELETE /kegiatan/[id]`    | `POST/GET /kegiatan/[id]/rk-anggota`, `DELETE /kegiatan/[id]/rk-anggota/[rkAnggotaId]` |
| Aktivitas     | `GET/POST /aktivitas`          | `GET/PATCH/DELETE /aktivitas/[id]`   | —                                                                    |
| RK Anggota Anggota | `GET/POST /rk-anggota/[id]/anggota` | `DELETE /rk-anggota/[id]/anggota/[pegawaiId]` | M2M anggota                                                  |
| Pegawai       | `GET/POST /pegawai`            | `GET/PATCH/DELETE /pegawai/[id]`     | —                                                                    |
| Organizations | `GET/POST /organizations`      | —                                    | —                                                                    |
| Unit Kerja    | `GET /unit-kerja`              | —                                    | —                                                                    |
| Anggota Tim   | `GET /anggota-tim/check-ketua` | —                                    | Cek status ketua                                                     |
| Siklus Penugasan | `GET/POST /siklus-penugasan` | —                                    | `POST /siklus-penugasan/[id]/release`, `POST /siklus-penugasan/[id]/close`, `POST /siklus-penugasan/[id]/schedule-release` |
| Laporan Bulanan  | `GET/POST /laporan-bulanan`  | `GET/DELETE /laporan-bulanan/[id]`   | — |
| Cron Penugasan | `POST /cron/penugasan/open-cycles` | —                                | `POST /cron/penugasan/release-scheduled`, `POST /cron/penugasan/close-cycles` — semua butuh header `x-cron-secret` |


## Adding a New Domain Module


| Endpoint       | Filters                                                           |
| -------------- | ----------------------------------------------------------------- |
| `/tim`         | `organizationId`                                                  |
| `/iku`         | `organizationId`, `periodeId`, `timId`, `search`, `page`, `limit` |
| `/rk-ketua`    | `ikuId`, `timId`                                                  |
| `/proyek`      | `rkKetuaId`, `picId`                                              |
| `/rk-anggota`  | `proyekId`, `pegawaiId`                                           |
| `/iki-anggota` | `rkAnggotaId`                                                     |
| `/kegiatan`    | `proyekId`, `search`, `page`, `limit`                             |
| `/aktivitas`   | `kegiatanRKAnggotaId`, `rkAnggotaId`, `kegiatanId`, `status`      |


### API Response Format

```json
{
  "success": true,
  "data": [...],
  "total": 42
}
```

Error response:

```json
{
  "error": "Validation failed",
  "details": [...]
}
```

## Authentication

- **Provider**: NextAuth v5 (Credentials — email/password)
- **Strategy**: JWT (bukan database sessions)
- **Session data**: `user.id`, `user.pegawai` (id, nip, namaLengkap, jabatan, unitKerja), `user.organizations` (id, name, role)
- **Middleware**: `middleware.ts` → re-exports dari `src/infrastructure/auth/middleware.ts`
- **Protected routes**: `/dashboard/`* dan `/api/v1/*` memerlukan session
- **Login page**: `/login`

## Seed Data

## Default Seed Data

After `npm run db:seed`:


| User      | Email                                             | Password  | Role    |
| --------- | ------------------------------------------------- | --------- | ------- |
| Admin     | [admin@kinara.dev](mailto:admin@kinara.dev)     | Admin123! | PPK     |
| Ketua Tim | [ketua@kinara.dev](mailto:ketua@kinara.dev)     | Ketua123! | PEGAWAI |
| Anggota   | [anggota@kinara.dev](mailto:anggota@kinara.dev) | Anggota123! | PEGAWAI |


Includes: 1 Organization, 1 UnitKerja, 1 PeriodeKinerja, 1 Tim with 2 members, IKU hierarchy chain.

## Common Development Tasks

Seed includes: 1 Organization, 1 UnitKerja, 1 PeriodeKinerja, 1 Tim with 2 AnggotaTim, hierarki lengkap (IKU → RKKetua → Proyek → Kegiatan + RKAnggota → KegiatanRKAnggota → 3 Aktivitas).

## Dashboard Pages


| Route              | Deskripsi                              |
| ------------------ | -------------------------------------- |
| `/login`           | Halaman login                          |
| `/dashboard`       | Overview ringkasan kinerja (demo data) |
| `/iku`             | Daftar IKU per periode                 |
| `/rk-ketua`        | Rencana Kinerja Ketua Tim              |
| `/proyek`          | Daftar proyek                          |
| `/proyek/[id]`     | Detail proyek                          |
| `/rk-anggota`      | Rencana Kinerja Anggota                |
| `/iki-anggota`     | IKI Anggota                            |
| `/task`            | Daftar task item                       |
| `/tim`             | Manajemen tim                          |
| `/pegawai`         | Daftar pegawai                         |
| `/pegawai/[id]`    | Detail pegawai                         |
| `/rencana-kinerja` | Overview rencana kinerja               |
| `/capaian`         | Capaian kinerja                        |
| `/laporan-bulanan` | Daftar laporan bulanan                 |
| `/laporan-bulanan/[id]` | Detail laporan bulanan (print)    |


## UI Components

### Layout

- `AppShell` — Main layout wrapper (sidebar + header + content)
- `Header`, `Sidebar`, `MobileSidebar` — Navigation components

### Shared Components

- `DataTable` — Wrapper TanStack React Table
- `StatCard` — Kartu statistik dengan ikon dan trend
- `ProgressBar` — Progress bar dengan label
- `StatusBadge` — Badge warna berdasarkan status enum
- `PageHeader` — Header halaman dengan breadcrumb
- `EmptyState` — Placeholder state kosong
- `AvatarGroup`, `AvatarInitials` — Avatar components

### Task Views

- `TaskTableView` — Tampilan tabel
- `TaskKanbanView` — Tampilan kanban board
- `TaskGanttView` — Tampilan gantt chart
- `TaskCalendarView` — Tampilan kalender

### UI Primitives (shadcn/ui)

Avatar, Badge, Breadcrumb, Button, Card, Checkbox, Collapsible, Dialog, DropdownMenu, Input, Label, Progress, ScrollArea, Select, Separator, Sheet, Skeleton, Table, Tabs, Textarea, Tooltip.

## File Structure (Domain Modules)

Setiap domain mengikuti pola yang sama:

### Query with filters

- Always filter `deletedAt IS NULL` for soft deletes
- Use repository filter types (e.g., `IKUFilter`)
- Implement pagination with `skip` and `take`

## Testing

```bash
npm test                 # Run all tests
npm run test:ui          # Interactive UI
npm test -- --watch      # Watch mode
npm test -- src/core     # Test specific directory
```

Struktur file per domain:

```
src/core/entities/<Entity>.ts                    # Domain entity class (immutable, validasi)
src/core/repositories/I<Entity>Repository.ts     # Interface + DTOs + Filters
src/core/use-cases/<domain>/                     # Create, Get, List, Update, Delete use cases
src/shared/validations/<domain>.validation.ts    # Zod schemas (create, update, filter)
src/infrastructure/database/repositories/Prisma<Entity>Repository.ts  # Prisma implementation
src/app/api/v1/<domain>/route.ts                 # GET (list) + POST
src/app/api/v1/<domain>/[id]/route.ts            # GET + PATCH + DELETE
src/presentation/hooks/use-<domain>.ts           # React Query hooks (query + mutation)
src/app/(dashboard)/<domain>/page.tsx            # Dashboard page
```

### Implemented Domains


| Domain         | Entity          | Use Cases      | API            | Hooks           | Page         |
| -------------- | --------------- | -------------- | -------------- | --------------- | ------------ |
| `organization` | Organization    | 5 (CRUD+List)  | /organizations | —               | —            |
| `pegawai`      | Pegawai         | 5 (CRUD+List)  | /pegawai       | use-pegawai     | /pegawai     |
| `tim`          | Tim, AnggotaTim | 5 + AddAnggota | /tim           | use-tim         | /tim         |
| `iku`          | IKU             | 5 (CRUD+List)  | /iku           | use-iku         | /iku         |
| `rk-ketua`     | RKKetua         | 5 (CRUD+List)  | /rk-ketua      | use-rk-ketua    | /rk-ketua    |
| `proyek`       | Proyek          | 5 (CRUD+List)  | /proyek        | use-proyek      | /proyek      |
| `rk-anggota`   | RKAnggota       | 5 (CRUD+List)  | /rk-anggota    | use-rk-anggota  | /rk-anggota  |
| `kegiatan`     | Kegiatan        | 5 + Assign     | /kegiatan      | use-kegiatan    | (TBD)        |
| `aktivitas`    | Aktivitas       | 5 (CRUD+List)  | /aktivitas     | use-aktivitas   | /aktivitas   |


## Testing

- **Framework**: Vitest dengan V8 coverage
- **Setup**: `tests/setup.ts`
- **Helpers**: `tests/utils/test-helpers.ts`
- **Existing tests**: `tests/api/tim.test.ts`, `tests/api/proyek.test.ts`, `tests/api/task-item.test.ts`
- **Config**: `vitest.config.ts` — alias `@` → `./src`

## Dokumentasi Kode

Setiap perubahan kode di `src/` harus menyertakan dokumentasi in-code yang membantu developer lain:

- **Komentar singkat** — workaround, constraint framework, alasan urutan operasi
- **JSDoc sedang** — export publik (hook, util, fungsi infra)
- **Blok panjang** — use case, auth, API dengan aturan bisnis/otorisasi

Bahasa komentar: **Indonesia**. Identifier: **Inggris**. Jangan mengomentari kode yang sudah jelas dari nama simbol.

| Sumber | Lokasi |
|--------|--------|
| Rule Cursor (always on) | `.cursor/rules/code-documentation.mdc` |
| Panduan lengkap | `docs/CODE_DOCUMENTATION.md` |
| Agent lain | `AGENTS.md` |
| Hook pengingat setelah edit | `.cursor/hooks.json` |

## Conventions

- Bahasa Indonesia untuk nama domain, field bisnis, dan UI text
- Bahasa Inggris untuk kode teknis, variable, function names
- Semua tabel menggunakan snake_case (`@map`), model menggunakan PascalCase
- Field timestamp: `createdAt`, `updatedAt`, `deletedAt` (mapped ke snake_case)
- Unique constraint selalu include `deletedAt` untuk mendukung soft delete
- `sortOrder` default `65535` (fractional indexing ready)
- API versioning: `/api/v1/`
