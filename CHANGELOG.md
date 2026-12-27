# Changelog

All notable changes to Kinara are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Bukti dukung can be deleted: the uploader deletes a pending one, the uploader or an RK member deletes a rejected one; the record is kept, the file is permanently removed from Google Drive or Kinara and its quota is freed (ADR 0012)
- Weekly assignment cycles run themselves: `open-cycles` opens each tim's Sunday–Saturday week (WITA calendar) already released, and the delegation forms prepare the chosen week through `POST /api/v1/siklus-penugasan/ensure-weekly` when no cycle exists yet, so ketua tim no longer create or release weekly cycles
- Installable mobile PWA under `/m` (phase 1): Hari ini with Catat aktivitas, Tugas saya, manifest, icons, service worker and offline page
- Optional Google Drive storage for bukti dukung: pegawai connect their own Drive (`drive.file`), files upload into `Kinara - Bukti Dukung/<tahun>/<bulan>/<proyek>/<kegiatan>` with a `YYYY-MM - <aktivitas> - <judul>` name, are shared view-only, and the Drive link is saved on the lampiran (off until Google env vars are set; ADR 0009)
- Multi-view task UI: table, Kanban, Gantt, calendar views
- Inline task creation on task page with enhanced dropdown
- Pegawai detail page (`/pegawai/[id]`)
- IKU, RK Anggota, RK Ketua, and Tim dashboard pages
- Public privacy policy page at `/kebijakan-privasi` for the Google OAuth consent screen, linked from the login footer
- Optional "Masuk dengan Google" for existing active pegawai (no account creation, roles unchanged, password login kept; off until `AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET` are set)

### Changed
- Uploading a file as bukti dukung requires a connected Google Drive while the integration is on; a failed Drive upload can be retried and is no longer stored in Kinara (ADR 0009)
- Kirim verifikasi is refused while a rejected bukti dukung remains
- Delegasi Tugas has one "Bagikan tugas" form instead of the per-member and "Delegasi Massal" forms: Untuk kapan (Minggu ini, Minggu depan, Bulan ini, Tanpa siklus), Untuk siapa (tap one or more anggota), Kegiatan apa (searchable by name; the server reuses or creates the RK Anggota), and the tasks with the tenggat picked as a day of the chosen week (Friday by default). Period and last kegiatan are remembered, Output, Kategori and target sit under "Detail lain", and text and buttons are larger
- Delegasi Tugas shows one status line per tim and each anggota's task count for this week; manual cycle controls moved under "Atur siklus"
- `close-cycles` also closes ended DRAFT cycles and reads "today" in WITA
- Motion pass (BPS Kaltara motion standard T1–T7): page content fades and rises on every dashboard and `/m` route change, collapsibles and expandable rows animate with rotating chevrons, view switches, calendar months, loaded sections, empty states, new list items, filter chips and the notification badge/list fade in, kanban drag no longer moves the source card twice, transitions use explicit properties and DS durations, and `tests/e2e/motion-recording.spec.ts` records review videos uploaded by CI
- Task page revamped with inline creation and enhanced dropdown UI
- Pegawai page: extracted modals into standalone components, simplified page logic
- Pegawai types strengthened to prevent runtime data mismatches

### Fixed
- An aktivitas with a rejected bukti dukung could never be verified as Selesai
- Pegawai who never connected Google Drive were told their permission had expired
- Creating a weekly cycle in a UTC+8 browser saved Saturday–Friday instead of Sunday–Saturday
- Delegation forms could not offer a week that started in the previous month (for example 27 Dec–2 Jan on 1 Jan)
- DatePicker string–Date conversion bridge in task UI
- Duplicate imports on task UI removed
- `handleDateChange` type errors resolved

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
- Audit trail via `ActivityLog` model with field-level change tracking
- TanStack React Query hooks for all domains
- shadcn/ui component library (Radix UI primitives + Tailwind)
- Vitest test setup with V8 coverage
- Docker Compose with PostgreSQL 16 + Redis 7
- Database seed with sample organization, users, and full performance hierarchy
- Incremental V2: composition root (`src/application/composition/`), typed errors (`src/application/errors/`), centralized HTTP error mapper (`src/interface-adapters/`)
- `Result<T, E>` primitive in `src/shared-kernel/`

[Unreleased]: https://github.com/fachriizzudin/kinara/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/fachriizzudin/kinara/releases/tag/v0.1.0
