# Changelog

All notable changes to Kinara are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Multi-view task UI: table, Kanban, Gantt, calendar views
- Inline task creation on task page with enhanced dropdown
- Pegawai detail page (`/pegawai/[id]`)
- IKU, RK Anggota, RK Ketua, and Tim dashboard pages
- ADR 0003 + prototype `ActivityLog` writer untuk update/softDelete Pegawai
  (in-tx, diff field-level; rollout entity lain menyusul)

### Changed
- Task page revamped with inline creation and enhanced dropdown UI
- Pegawai page: extracted modals into standalone components, simplified page logic
- Pegawai types strengthened to prevent runtime data mismatches
- Klaim docs audit trail diselaraskan: prototype Pegawai, bukan "seluruh entitas"

### Fixed
- DatePicker string–Date conversion bridge in task UI
- Duplicate imports on task UI removed
- `handleDateChange` type errors resolved
- Login web: `authenticateCredentials` mengabaikan field ekstra body NextAuth
  (`csrfToken`/`callbackUrl`) agar `.strict()` Zod tidak menolak credentials sah

---

## [0.1.0] — 2026-02-11

### Added
- Clean Architecture skeleton: `core/`, `infrastructure/`, `presentation/`, `shared/`
- Domain entities: User, Pegawai, UnitKerja, PeriodeKinerja, Tim, AnggotaTim, IKU, RKKetua, Proyek, RKAnggota, TaskItem
- Repository interfaces and Prisma implementations for all domains
- Use cases (Create, List, Get, Update, Delete) for all domains
- REST API v1 at `/api/v1/` covering all domains
- NextAuth v5 JWT authentication (Credentials provider, 30-day sessions)
- Role-based authorization: PPK, ADMIN_HR, ATASAN, PEGAWAI, AUDITOR
- Soft delete on all entities via `deletedAt` timestamp
- `ActivityLog` model (schema only at 0.1.0 — writer datang kemudian, ADR 0003)
- TanStack React Query hooks for all domains
- shadcn/ui component library (Radix UI primitives + Tailwind)
- Vitest test setup with V8 coverage
- Docker Compose with PostgreSQL 16 + Redis 7
- Database seed with sample organization, users, and full performance hierarchy
- Incremental V2: composition root (`src/application/composition/`), typed errors (`src/application/errors/`), centralized HTTP error mapper (`src/interface-adapters/`)
- `Result<T, E>` primitive in `src/shared-kernel/`

[Unreleased]: https://github.com/fachriizzudin/kinara/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/fachriizzudin/kinara/releases/tag/v0.1.0
