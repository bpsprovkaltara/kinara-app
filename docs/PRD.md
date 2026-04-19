# PRD: CaKEP — Sistem Manajemen Kinerja ASN

> **Product Requirements Document (Ringkas)**
> Versi: 1.1.0 | Status: In Development
> Dokumen PRD sangat panjang dari kebijakan ASN (jika ada) disimpan di luar repo organisasi; gunakan salinan internal bila tersedia.

---

## 1. Ringkasan Produk

**CaKEP** (Catatan Kinerja Elektronik Pegawai) adalah aplikasi web untuk mengelola Sasaran Kinerja Pegawai (SKP) Aparatur Sipil Negara sesuai PermenPANRB No. 6 Tahun 2022. Aplikasi mendigitalisasi seluruh siklus manajemen kinerja: perencanaan, pelaksanaan, pemantauan, dan penilaian.

### Target Pengguna

Seluruh pegawai ASN (PNS & PPPK) pada instansi pemerintah.

### Masalah yang Diselesaikan


| Masalah                                            | Solusi CaKEP                                |
| -------------------------------------------------- | ------------------------------------------- |
| Penyusunan SKP manual via Excel (2-3 hari/pegawai) | Form digital terstruktur (<1 hari)          |
| Cascading target tidak otomatis                    | Hierarki IKU → RK → Proyek → Task otomatis  |
| Tidak ada tracking progres real-time               | Dashboard & multi-view (Kanban, Gantt, dll) |
| Perhitungan capaian manual & rawan error           | Kalkulasi otomatis dari task completion     |
| Tidak ada audit trail                              | ActivityLog mencatat setiap perubahan       |
| Dokumen bukti dukung tercecer                      | Upload terpusat per task item               |


---

## 2. User Roles & Personas

### Role Hierarchy


| Role                              | Level | Tanggung Jawab                               |
| --------------------------------- | ----- | -------------------------------------------- |
| **PPK** (Pejabat Penilai Kinerja) | 30    | Menetapkan IKU organisasi, approve penilaian |
| **ADMIN_HR**                      | 25    | Kelola data pegawai, generate laporan        |
| **ATASAN**                        | 20    | Menilai bawahan, approve RK                  |
| **PEGAWAI**                       | 15    | Input capaian, kelola task sendiri           |
| **AUDITOR**                       | 10    | Read-only, audit trail                       |


### Konteks Tim

- Satu pegawai bisa di beberapa tim sekaligus
- **Ketua Tim**: CRUD seluruh data tim (RK Ketua, Proyek, RK Anggota, dll)
- **Anggota Tim**: CRUD hanya data milik sendiri

---

## 3. Hierarki Kinerja (Core Domain)

```
Organisasi
  └── Periode Kinerja (Tahunan/Bulanan)
        └── IKU (Indikator Kinerja Utama)
              │   Ditetapkan oleh PPK, target persentase 0-100%
              │   Opsional terikat ke Tim
              │
              └── RK Ketua (Rencana Kinerja Ketua Tim)
                    │   Per Tim, status: DRAFT → DIAJUKAN → DISETUJUI → FINAL
                    │
                    └── Proyek
                          │   PIC: Pegawai penanggung jawab
                          │   Status: DRAFT → BERJALAN → SELESAI → DIBATALKAN
                          │
                          └── RK Anggota (Rencana Kinerja Anggota)
                                │   Per Pegawai, cascading dari Proyek
                                │
                                └── IKI Anggota (Indikator Kinerja Individu)
                                      │   Bobot persentase per indikator
                                      │
                                      └── Task Item
                                            Status: TODO → IN_PROGRESS → DONE → BLOCKED
                                            Due date, completed at
```

---

## 4. Fitur per Modul

### 4.1 Manajemen Organisasi & Pegawai

- **Organisasi**: Multi-tenant, setiap organisasi punya slug unik
- **Unit Kerja**: Hierarki (parent-child), eselon level, kepala unit
- **Pegawai**: NIP, jabatan, jenis jabatan (JPT/Administrator/Pengawas/Pelaksana/Fungsional), golongan, atasan langsung
- **Periode Kinerja**: Tahunan atau bulanan, status lifecycle (DRAFT → AKTIF → PENILAIAN → SELESAI → LOCKED)

### 4.2 Manajemen Tim

- Buat tim dalam organisasi
- Tambah/hapus anggota
- Tetapkan ketua tim (`isKetua`)
- Satu pegawai bisa multi-tim

### 4.3 Hierarki Kinerja (IKU → TaskItem)

- **IKU**: CRUD oleh PPK/Admin HR, target persentase, filter per organisasi/periode/tim
- **RK Ketua**: Terikat IKU + Tim, approval workflow
- **Proyek**: Terikat RK Ketua, assignment PIC, timeline (start/end date)
- **RK Anggota**: Terikat Proyek + Pegawai, approval workflow
- **IKI Anggota**: Terikat RK Anggota, bobot persentase
- **Task Item**: Unit kerja terkecil, status kanban, due date tracking

### 4.4 Dashboard & Visualisasi

- **Ringkasan KPI**: Stat cards (jumlah IKI, capaian rata-rata, total proyek, task completion)
- **Capaian IKU**: Progress bar per indikator
- **Tim Saya**: Daftar tim dengan anggota
- **Task Terbaru**: Quick view task terakhir
- **Proyek Aktif**: Tabel proyek dengan progress dan deadline

### 4.5 Multi-View Task


| View         | Deskripsi                          |
| ------------ | ---------------------------------- |
| **Table**    | Sortable, filterable data table    |
| **Kanban**   | Drag-and-drop board per status     |
| **Gantt**    | Timeline chart per task            |
| **Calendar** | Calendar view berdasarkan due date |


### 4.6 Audit Trail

- Model `ActivityLog` mencatat: who (actorId), what (entityType + entityId + verb), when (epoch), field changed (old/new value)
- Tersedia untuk semua entity dalam hierarki kinerja

---

## 5. Spesifikasi Teknis

### 5.1 API Design

- RESTful API di `/api/v1/`
- Authentication: NextAuth JWT session
- Input validation: Zod schemas
- Response format: `{ success, data, total }` atau `{ error, details }`
- Soft delete: semua DELETE endpoint melakukan soft delete (`deletedAt`)
- Pagination: `page` + `limit` query parameters

### 5.2 Data Constraints


| Aspek       | Spesifikasi                                       |
| ----------- | ------------------------------------------------- |
| Primary Key | UUID v4                                           |
| Text fields | VARCHAR(500) untuk nama, TEXT untuk deskripsi     |
| Decimal     | Decimal(5,2) untuk target/bobot (0.00-100.00)     |
| Sort Order  | Float, default 65535, fractional indexing ready   |
| Unique      | Code + parent + deletedAt (soft delete safe)      |
| Timestamps  | createdAt, updatedAt (auto), deletedAt (nullable) |


### 5.3 Security


| Fitur            | Implementasi                                      |
| ---------------- | ------------------------------------------------- |
| Authentication   | Email + Password (bcrypt hashing)                 |
| Session          | JWT token (30 hari max age)                       |
| RBAC             | OrganizationRole per user per organisasi          |
| Middleware       | Route protection untuk /dashboard/* dan /api/v1/* |
| Input Validation | Zod schemas di setiap endpoint                    |
| SQL Injection    | Prisma parameterized queries                      |
| Soft Delete      | Data tidak pernah hilang permanen                 |


### 5.4 Non-Functional Requirements


| Metrik           | Target                                        |
| ---------------- | --------------------------------------------- |
| Page Load        | < 2 detik (FCP)                               |
| API Response     | < 500ms (p95)                                 |
| Concurrent Users | 1,000 per instance                            |
| Uptime           | 99.5%                                         |
| Browser Support  | Chrome 90+, Firefox 90+, Safari 14+, Edge 90+ |


---

## 6. Status Implementasi Saat Ini

### Sudah Diimplementasikan

- Clean Architecture setup (4 layer)
- Database schema (534 baris, 15 model, 8 enum)
- Authentication (NextAuth v5, JWT, Credentials)
- Authorization middleware & helper functions
- 12 domain entities dengan validasi
- 12 repository interfaces + Prisma implementations
- 42 use cases (9 domains x CRUD+List)
- REST API endpoints (11 resource groups)
- Zod validation schemas (11 domain files)
- React Query hooks (8 domain files)
- Dashboard UI (13 pages)
- UI component library (shadcn/ui + custom shared)
- Multi-view task (Table, Kanban, Gantt, Calendar)
- Seed data (3 users, full hierarchy)
- Docker Compose (PostgreSQL + Redis)
- Vitest test setup + 3 API test suites

### Belum Diimplementasikan

- Capaian & pelaporan (input realisasi, bukti dukung)
- Approval workflow (submit → review → approve/reject)
- Penilaian SKP & perilaku kerja
- Notification system (in-app + email)
- Export/import (PDF, Excel, CSV)
- Analytics & custom reporting
- Command palette & keyboard shortcuts
- File upload (bukti dukung)
- Redis caching integration
- Rate limiting
- MFA (TOTP)
- Mobile responsive optimization
- Integrasi SIMPEG & e-Kinerja BKN

---

## 7. Referensi Regulasi

- **PP No. 30 Tahun 2019** — Penilaian Kinerja PNS
- **PermenPANRB No. 6 Tahun 2022** — Pengelolaan Kinerja Pegawai ASN
- **PermenPANRB No. 1 Tahun 2023** — Jabatan Fungsional
- **PerBKN No. 3 Tahun 2023** — Petunjuk Teknis Penilaian Kinerja PNS

---

## 8. Glosarium


| Istilah       | Definisi                                                |
| ------------- | ------------------------------------------------------- |
| **SKP**       | Sasaran Kinerja Pegawai                                 |
| **ASN**       | Aparatur Sipil Negara (PNS + PPPK)                      |
| **IKU**       | Indikator Kinerja Utama — target organisasi per periode |
| **IKI**       | Indikator Kinerja Individu — metrik terukur per pegawai |
| **RK**        | Rencana Kinerja — perencanaan target                    |
| **PPK**       | Pejabat Penilai Kinerja                                 |
| **PIC**       | Person In Charge — penanggung jawab proyek              |
| **JPT**       | Jabatan Pimpinan Tinggi                                 |
| **Cascading** | Proses menurunkan target dari pimpinan ke bawahan       |
| **BKN**       | Badan Kepegawaian Negara                                |
| **SIMPEG**    | Sistem Informasi Manajemen Kepegawaian                  |


