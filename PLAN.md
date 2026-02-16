# PLAN.md — CaKEP Development Roadmap

> Status: In Development (Phase 1 selesai, Phase 2 in progress)
> Last updated: Februari 2026

---

## Status Proyek Saat Ini

### Apa yang Sudah Selesai

| Area | Detail | File Count |
|------|--------|------------|
| **Architecture** | Clean Architecture 4-layer setup | — |
| **Database Schema** | 15 model, 8 enum, 2 migration | `prisma/schema.prisma` (534 baris) |
| **Authentication** | NextAuth v5, JWT, Credentials, middleware | 3 files di `src/infrastructure/auth/` |
| **Domain Entities** | 12 entity class dengan validasi & immutable pattern | `src/core/entities/` |
| **Repository Interfaces** | 12 interface + DTO + Filter definitions | `src/core/repositories/` |
| **Use Cases** | 42 use case classes (9 domain x CRUD+List) | `src/core/use-cases/` |
| **Prisma Repositories** | 10 implementasi repository | `src/infrastructure/database/repositories/` |
| **API Routes** | 22 route files, 11 resource groups | `src/app/api/v1/` |
| **Validation Schemas** | 11 Zod schema files | `src/shared/validations/` |
| **React Query Hooks** | 8 hook files (per domain) | `src/presentation/hooks/` |
| **Dashboard Pages** | 13 halaman + 1 login page | `src/app/(dashboard)/` |
| **UI Components** | 20+ shadcn/ui, 8 shared, 4 task views, 4 layout | `src/presentation/components/` |
| **Authorization** | Helper functions untuk hierarki akses | `src/shared/utils/check-authorization.ts` |
| **Seed Data** | 3 user, full hierarchy chain | `prisma/seed.ts` |
| **Docker** | PostgreSQL 16 + Redis 7 | `docker-compose.yml` |
| **Testing Setup** | Vitest config + 3 API test files | `tests/` |

---

## Phase 1: Foundation (SELESAI)

- [x] Project setup (Next.js 15, TypeScript strict, Tailwind, shadcn/ui)
- [x] Docker Compose (PostgreSQL 16, Redis 7)
- [x] Database schema design (Prisma)
- [x] Authentication system (NextAuth v5, JWT, Credentials)
- [x] Auth middleware (route protection)
- [x] Clean Architecture layer structure
- [x] Organization & UnitKerja domain
- [x] Pegawai domain (entity, repo, use cases, API, hooks, page)
- [x] Tim domain + AnggotaTim management
- [x] Seed data script

---

## Phase 2: Core Hierarchy (IN PROGRESS)

### Selesai

- [x] IKU domain (entity → API → hooks → page)
- [x] RK Ketua domain (entity → API → hooks → page)
- [x] Proyek domain + detail page
- [x] RK Anggota domain (entity → API → hooks → page)
- [x] IKI Anggota domain (entity → API → hooks → page)
- [x] Task Item domain + multi-view (Table, Kanban, Gantt, Calendar)
- [x] Authorization helpers (canAccessRKAnggota, canAccessIKIAnggota, canAccessTaskItem)
- [x] Dashboard page dengan overview (demo data)
- [x] API Client typed wrapper
- [x] ActivityLog model di schema

### Belum Selesai

- [ ] **Dashboard data real**: Ganti demo data di `/dashboard` dengan data API aktual
- [ ] **Rencana Kinerja overview page**: Halaman `/rencana-kinerja` masih placeholder
- [ ] **Capaian page**: Halaman `/capaian` masih placeholder
- [ ] **Pagination UI**: Implementasi pagination component di semua list pages
- [ ] **Search & filter UI**: Form filter di halaman list (saat ini filter via query params saja)
- [ ] **Form dialogs**: Create/Edit dialog forms di semua dashboard pages
- [ ] **Delete confirmation**: Confirmation dialog sebelum soft delete
- [ ] **Error handling UI**: Toast notifications untuk success/error feedback
- [ ] **Loading states**: Skeleton loading di semua pages
- [ ] **Empty states**: Proper empty state saat data kosong
- [ ] **Test coverage**: Tambah test untuk semua domain (baru 3 dari 9)

---

## Phase 3: Workflow & Capaian

Fokus: Approval workflow, input capaian, dan bukti dukung.

- [ ] **Status workflow engine**: Transisi status RK (DRAFT → DIAJUKAN → DISETUJUI/REVISI → FINAL)
- [ ] **Submit for approval**: Action button untuk submit RK ke atasan/ketua tim
- [ ] **Approval/rejection**: UI untuk review dan approve/reject RK
- [ ] **Revision flow**: Flow untuk revisi setelah rejection
- [ ] **Capaian input**: Form input realisasi per IKI Anggota
- [ ] **Bukti dukung upload**: File upload per task item / IKI Anggota
- [ ] **Kalkulasi capaian otomatis**: Hitung persentase capaian dari task completion
- [ ] **Progress aggregation**: Roll-up progress dari TaskItem → IKIAnggota → RKAnggota → Proyek → RKKetua → IKU
- [ ] **Status proyek auto-update**: Update status proyek berdasarkan task completion

---

## Phase 4: Penilaian & Notifikasi

Fokus: Penilaian SKP end-to-end dan notification system.

- [ ] **Penilaian SKP**: Form penilaian oleh atasan
- [ ] **Penilaian perilaku kerja**: Aspek non-teknis (orientasi pelayanan, komitmen, dll)
- [ ] **Predikat kinerja**: Kalkulasi otomatis (Sangat Baik / Baik / Cukup / Kurang / Sangat Kurang)
- [ ] **Periode lifecycle**: Transisi status periode (DRAFT → AKTIF → PENILAIAN → SELESAI → LOCKED)
- [ ] **Notification system**: In-app notifications
- [ ] **Email notifications**: Kirim email untuk approval requests, deadline reminders
- [ ] **Reminder deadline**: Auto-reminder sebelum due date task
- [ ] **Activity feed**: Timeline aktivitas per proyek/tim

---

## Phase 5: Analytics & Export

Fokus: Reporting, export, dan analytics.

- [ ] **Dashboard analytics**: Grafik tren capaian per bulan/kuartal
- [ ] **Custom reporting**: Report builder per organisasi/unit kerja
- [ ] **Export PDF**: Generate SKP format BKN dalam PDF
- [ ] **Export Excel**: Export data list ke XLSX
- [ ] **Export CSV**: Bulk export data
- [ ] **Import pegawai**: Import data pegawai dari CSV/Excel
- [ ] **Print-ready views**: Halaman cetak untuk SKP dan laporan

---

## Phase 6: Polish & Performance

Fokus: UX improvements, performance, dan production readiness.

- [ ] **Command palette**: Ctrl+K search untuk navigasi cepat
- [ ] **Keyboard shortcuts**: Hotkeys untuk aksi umum
- [ ] **Drag & drop**: Reorder items, move tasks antar status di Kanban
- [ ] **Inline editing**: Edit langsung di tabel tanpa dialog
- [ ] **Bulk operations**: Multi-select + bulk update/delete
- [ ] **Optimistic updates**: TanStack Query optimistic mutations
- [ ] **Redis caching**: Cache frequent queries (list endpoints)
- [ ] **Rate limiting**: API rate limiting per user
- [ ] **Error boundary**: React error boundaries di setiap section
- [ ] **SEO & metadata**: Dynamic page titles dan meta tags
- [ ] **Mobile responsive**: Optimisasi layout untuk tablet & mobile
- [ ] **PWA**: Progressive Web App support
- [ ] **Performance audit**: Lighthouse score optimization

---

## Phase 7: Security & Compliance

Fokus: Hardening keamanan dan compliance.

- [ ] **MFA (TOTP)**: Google Authenticator / app authenticator
- [ ] **Password policy**: Enforce complexity (min 8 chars, uppercase, lowercase, number, special)
- [ ] **Account lockout**: Lock setelah 5x gagal login
- [ ] **Session timeout**: Configurable idle timeout
- [ ] **Audit trail UI**: Halaman untuk view audit trail per entity
- [ ] **Data retention**: Configurable retention policy
- [ ] **CSRF protection**: Token-based CSRF di forms
- [ ] **Content Security Policy**: HTTP security headers
- [ ] **Penetration testing**: Security audit

---

## Phase 8: Integration & Enhancement

Fokus: Integrasi external dan fitur lanjutan.

- [ ] **Integrasi SIMPEG**: Sinkronisasi data pegawai dari sistem kepegawaian
- [ ] **Integrasi e-Kinerja BKN**: Sinkronisasi data kinerja nasional
- [ ] **SSO**: Single Sign-On dengan identity provider pemerintah
- [ ] **Webhook support**: Event notifications ke external systems
- [ ] **API documentation**: Swagger/OpenAPI spec
- [ ] **Template IKI**: Library template indikator kinerja per jabatan
- [ ] **AI-assisted**: Rekomendasi IKI berdasarkan jabatan, analisis tren kinerja
- [ ] **Multi-bahasa**: i18n support (minimal ID + EN)

---

## Technical Debt & Improvements

Item yang perlu diperbaiki/ditingkatkan dari kode saat ini:

| Priority | Item | Detail |
|----------|------|--------|
| **High** | Dashboard real data | `/dashboard` masih menggunakan demo/hardcoded data |
| **High** | Form dialogs | Banyak page belum punya form create/edit |
| **High** | Test coverage | Baru 3 dari 9 domain yang ada test-nya |
| **Medium** | Error toast | Belum ada user feedback untuk success/error actions |
| **Medium** | Loading skeleton | Belum semua page punya loading state |
| **Medium** | Pagination component | Pagination logic ada di API tapi belum ada UI |
| **Medium** | Redis integration | Redis sudah di Docker tapi belum dipakai di kode |
| **Low** | PeriodeKinerja domain | Belum ada API route & use cases (baru model saja) |
| **Low** | UnitKerja domain | Hanya ada GET endpoint, belum full CRUD |
| **Low** | ActivityLog writes | Model ada tapi belum ada kode yang menulis log |
| **Low** | File upload | UPLOAD_DIR di env tapi belum ada upload handler |

---

## Conventions untuk Development Selanjutnya

### Menambah Domain Baru

1. Entity di `src/core/entities/`
2. Repository interface di `src/core/repositories/`
3. Use cases di `src/core/use-cases/<domain>/`
4. Zod schemas di `src/shared/validations/`
5. Prisma repository di `src/infrastructure/database/repositories/`
6. API routes di `src/app/api/v1/<domain>/`
7. React Query hooks di `src/presentation/hooks/`
8. Dashboard page di `src/app/(dashboard)/<domain>/`

### Menambah Fitur ke Domain Existing

1. Tambah method di repository interface (core)
2. Buat use case baru (core)
3. Tambah Zod schema jika perlu (shared)
4. Implementasi di Prisma repository (infrastructure)
5. Tambah/update API route handler (app)
6. Tambah hook mutation/query (presentation)
7. Update UI page (app/dashboard)

### Prioritas Testing

1. Use cases — test business logic tanpa database
2. API routes — integration test dengan mock atau test DB
3. Repository — test Prisma queries (butuh test database)
4. Components — test rendering & interaksi (opsional, prioritas rendah)
