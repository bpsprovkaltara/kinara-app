# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev              # Start dev server (port 3000)
npm run build            # Production build
npm run lint             # ESLint
npm run type-check       # TypeScript type checking (tsc --noEmit)
npm test                 # Run Vitest tests
npm run test:ui          # Vitest with browser UI

# Database (requires Docker: docker-compose up -d)
npm run db:generate      # Generate Prisma client (run after schema changes)
npm run db:migrate       # Run migrations (prisma migrate dev)
npm run db:push          # Push schema without migration
npm run db:seed          # Seed with sample data
npm run db:studio        # Prisma Studio GUI on port 5555
```

## Architecture

Clean Architecture with strict layer separation. Dependencies flow inward: App → Infrastructure → Core.

- **`src/core/`** — Domain layer. Framework-agnostic. Contains entities with business logic, repository interfaces (contracts), and use cases. Zero external dependencies.
- **`src/infrastructure/`** — Implements core interfaces. Prisma repositories, NextAuth v5 config, middleware.
- **`src/app/`** — Next.js 15 App Router. Pages, layouts, API routes (`api/v1/`). Thin controllers that delegate to use cases.
- **`src/presentation/`** — Reusable UI components and React hooks.
- **`src/shared/`** — Utilities (`cn.ts`, `password.ts`) and Zod validation schemas.

### Key Patterns

- **Repository Pattern**: `src/core/repositories/` defines interfaces (e.g., `IOrganizationRepository`, `ITimRepository`), `src/infrastructure/database/repositories/` implements them with Prisma
- **Use Case Pattern**: Each business operation is a class in `src/core/use-cases/<domain>/` with constructor-injected repository dependencies (e.g., `CreateTim`, `ListIKIJPT`)
- **Soft Delete**: Entities use `deletedAt` field — filter accordingly in queries
- **Prisma Singleton**: `src/infrastructure/database/prisma/client.ts` — always import from here
- **Zod Validation**: All API input validated via schemas in `src/shared/validations/`

### Path Aliases (tsconfig.json)

- `@/*` → `src/*`
- `@/core/*`, `@/infrastructure/*`, `@/presentation/*`, `@/shared/*`

## Tech Stack

Next.js 15 + React 19, TypeScript (strict), PostgreSQL 16 + Prisma 6, Redis 7, NextAuth v5 (JWT sessions), Tailwind CSS 3, React Hook Form + Zod, TanStack React Query + React Table.

## Database

Schema in `prisma/schema.prisma`. UUID primary keys. Run `npm run db:generate` after any schema change.

### Enums

| Enum | Values |
|------|--------|
| `OrganizationRole` | PPK, ADMIN_HR, ATASAN, PEGAWAI, AUDITOR |
| `PeriodeStatus` | DRAFT, AKTIF, PENILAIAN, SELESAI, LOCKED |
| `RKStatus` | DRAFT, DIAJUKAN, DISETUJUI, REVISI, FINAL |
| `StatusProyek` | DRAFT, BERJALAN, SELESAI, DIBATALKAN |
| `StatusTaskItem` | TODO, IN_PROGRESS, DONE, BLOCKED |
| `JenisJabatan` | JPT, ADMINISTRATOR, PENGAWAS, PELAKSANA, FUNGSIONAL |
| `JenisPeriode` | TAHUNAN, BULANAN |
| `StatusPegawai` | AKTIF, CUTI, PENSIUN, PINDAH, NON_AKTIF |

### Performance Management Hierarchy

Struktur penugasan kinerja BPS mengikuti hierarki berikut:

```
RKJPT (Rencana Kinerja JPT — per pejabat JPT per periode)
 └── IKIJPT (Indikator Kinerja Individu JPT — target per IKI)
      └── Tim (assigned via timId)
           └── RKKetua (Rencana Kinerja Ketua Tim — per Tim)
                └── Proyek (PIC = Pegawai penanggung jawab)
                     └── RKAnggota (Rencana Kinerja Anggota — per Pegawai)
                          └── IKIAnggota (Indikator Kinerja Individu Anggota)
                               └── TaskItem (Item pekerjaan)
```

**Tim** (Team) — many-to-many via **AnggotaTim** join table:
- Setiap pegawai bisa tergabung di 2+ tim
- `AnggotaTim.isKetua` menandai ketua tim
- Ketua tim juga anggota di timnya sendiri

### Data Model (Key Models)

| Model | Table | Parent | Key Fields |
|-------|-------|--------|------------|
| Organization | organizations | — | name, slug, timezone |
| UnitKerja | unit_kerja | Organization | code, name, level, kepalaId |
| Pegawai | pegawai | User, Organization, UnitKerja | nip, namaLengkap, jabatan, jenisJabatan |
| PeriodeKinerja | periode_kinerja | Organization | year, status, isActive |
| Tim | tim | Organization | name, isActive |
| AnggotaTim | anggota_tim | Tim, Pegawai | isKetua (many-to-many join) |
| RKJPT | rk_jpt | Pegawai, Organization, PeriodeKinerja, UnitKerja | code, name, pegawaiId |
| IKIJPT | iki_jpt | RKJPT, Organization, PeriodeKinerja, Tim? | code, name, target (%), rkJptId, timId |
| RKKetua | rk_ketua | IKIJPT, Tim | code, name, status (RKStatus), ikiJptId |
| Proyek | proyek | RKKetua, Pegawai(PIC) | code, name, status (StatusProyek), rkKetuaId |
| RKAnggota | rk_anggota | Proyek, Pegawai | code, name, status (RKStatus) |
| IKIAnggota | iki_anggota | RKAnggota | code, name, bobot |
| TaskItem | task_items | IKIAnggota | code, name, status (StatusTaskItem) |

### Authorization Rules

- **RK JPT & IKI JPT**: Hanya PPK/Kepala Badan (CRUD)
- **RK Ketua s.d. Proyek**: Ketua Tim (CRUD), Anggota Tim (READ only)
- **RK Anggota s.d. TaskItem**: Ketua Tim (CRUD semua anggota), Anggota Tim (CRUD milik sendiri)

## API Endpoints

All endpoints require authentication via NextAuth session. Base path: `/api/v1/`.

| Resource | List/Create | Detail | Extra |
|----------|-------------|--------|-------|
| Tim | `GET/POST /tim` | `GET/PATCH/DELETE /tim/[id]` | `GET/POST /tim/[id]/anggota`, `DELETE /tim/[id]/anggota/[anggotaId]` |
| RK JPT | `GET/POST /rk-jpt` | `GET/PATCH/DELETE /rk-jpt/[id]` | — |
| IKI JPT | `GET/POST /iki-jpt` | `GET/PATCH/DELETE /iki-jpt/[id]` | — |
| RK Ketua | `GET/POST /rk-ketua` | `GET/PATCH/DELETE /rk-ketua/[id]` | — |
| Proyek | `GET/POST /proyek` | `GET/PATCH/DELETE /proyek/[id]` | — |
| RK Anggota | `GET/POST /rk-anggota` | `GET/PATCH/DELETE /rk-anggota/[id]` | — |
| IKI Anggota | `GET/POST /iki-anggota` | `GET/PATCH/DELETE /iki-anggota/[id]` | — |
| Task Item | `GET/POST /task-item` | `GET/PATCH/DELETE /task-item/[id]` | — |
| Organizations | `GET/POST /organizations` | — | — |

### Query Filters (GET list endpoints)

| Endpoint | Filters |
|----------|---------|
| `/tim` | `organizationId` |
| `/rk-jpt` | `pegawaiId`, `organizationId`, `periodeId`, `unitKerjaId` |
| `/iki-jpt` | `rkJptId`, `organizationId`, `periodeId` |
| `/rk-ketua` | `ikiJptId`, `timId` |
| `/proyek` | `rkKetuaId`, `picId` |
| `/rk-anggota` | `proyekId`, `pegawaiId` |
| `/iki-anggota` | `rkAnggotaId` |
| `/task-item` | `ikiAnggotaId`, `status` |

## Seed Data

Run `npm run db:seed` to populate sample data.

| User | Email | Password | Role |
|------|-------|----------|------|
| Admin (PPK) | admin@example.com | Admin123! | PPK |
| Ketua Tim | ketua@example.com | Test123! | PEGAWAI |
| Anggota Tim | pegawai@example.com | Test123! | PEGAWAI |

Seed includes: 1 Organization, 1 UnitKerja, 1 PeriodeKinerja, 1 Tim with 2 AnggotaTim, 1 RKJPT, 2 IKIJPT, full hierarchy chain (RKKetua → Proyek → RKAnggota → IKIAnggota → 3 TaskItems).

## File Structure (New Domain Modules)

Each domain follows the same pattern:

```
src/core/entities/<Entity>.ts              # Domain entity class
src/core/repositories/I<Entity>Repository.ts  # Interface + DTOs + Filters
src/core/use-cases/<domain>/               # Create, Get, List, Update, Delete
src/shared/validations/<domain>.validation.ts  # Zod schemas
src/infrastructure/database/repositories/Prisma<Entity>Repository.ts  # Prisma impl
src/app/api/v1/<domain>/route.ts           # GET (list) + POST
src/app/api/v1/<domain>/[id]/route.ts      # GET + PATCH + DELETE
```

Domains: `tim`, `rk-jpt`, `iki-jpt`, `rk-ketua`, `proyek`, `rk-anggota`, `iki-anggota`, `task-item`.
