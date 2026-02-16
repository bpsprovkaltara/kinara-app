# PRD.md - Product Requirements Document

Product Requirements Document untuk e-Kinerja SKP.

## Executive Summary

**e-Kinerja SKP** adalah platform manajemen kinerja pegawai ASN yang mengintegrasikan Indikator Kinerja Utama (IKU), Rencana Kinerja (RK), dan Indikator Kinerja Individu (IKI) dalam satu sistem terpadu.

Platform ini memungkinkan organisasi ASN untuk:
- Menetapkan target kinerja organisasi (IKU)
- Merencanakan kinerja tim berdasarkan IKU
- Mengelola proyek dan pekerjaan tim
- Melacak pencapaian individu pegawai
- Melakukan penilaian kinerja berbasis data

## Business Objectives

1. **Meningkatkan Transparansi**: Semua stakeholder dapat melihat target dan pencapaian kinerja
2. **Meningkatkan Akuntabilitas**: Setiap pegawai memiliki target yang jelas dan terukur
3. **Memfasilitasi Penilaian**: Proses penilaian kinerja menjadi lebih objektif dan terukur
4. **Meningkatkan Kolaborasi**: Tim dapat bekerja sama dalam mencapai target
5. **Mendukung Pengambilan Keputusan**: Data kinerja dapat digunakan untuk pengambilan keputusan strategis

## Target Users

### Primary Users
1. **PPK (Pejabat Penilai Kinerja)** - Kepala Badan/Organisasi
   - Menetapkan IKU organisasi
   - Melakukan penilaian kinerja
   - Melihat laporan kinerja organisasi

2. **Ketua Tim**
   - Merencanakan kinerja tim (RK Ketua)
   - Mengelola proyek
   - Merencanakan kinerja anggota (RK Anggota)
   - Melacak progress pekerjaan

3. **Pegawai/Anggota Tim**
   - Melihat target kinerja mereka
   - Melaporkan progress pekerjaan
   - Mengelola task items mereka

### Secondary Users
1. **Admin HR** - Mengelola data pegawai dan periode
2. **Atasan** - Review dan approve rencana kinerja
3. **Auditor** - Melihat laporan dan audit trail

## Core Features

### 1. Manajemen Organisasi

#### 1.1 Organisasi
- Membuat dan mengelola organisasi
- Mengatur timezone dan informasi dasar
- Mengelola member organisasi dengan role

**User Stories**:
- Sebagai PPK, saya ingin membuat organisasi baru agar dapat mengelola kinerja pegawai
- Sebagai Admin HR, saya ingin menambah member organisasi dengan role tertentu

#### 1.2 Unit Kerja
- Struktur organisasi hierarki (Eselon I, II, III, dst)
- Menentukan kepala unit kerja
- Mengelola pegawai per unit

**User Stories**:
- Sebagai Admin HR, saya ingin membuat struktur unit kerja hierarki
- Sebagai PPK, saya ingin melihat struktur organisasi lengkap

#### 1.3 Pegawai
- Profil pegawai (NIP, nama, jabatan, golongan, eselon)
- Status pegawai (Aktif, Cuti, Pensiun, Pindah, Non-Aktif)
- Hubungan atasan-bawahan
- Foto dan informasi kontak

**User Stories**:
- Sebagai Admin HR, saya ingin mengelola data pegawai
- Sebagai Pegawai, saya ingin melihat profil saya

### 2. Manajemen Periode Kinerja

#### 2.1 Periode Kinerja
- Membuat periode kinerja (tahunan/bulanan)
- Mengatur status periode (Draft, Aktif, Penilaian, Selesai, Locked)
- Mengaktifkan/menonaktifkan periode

**User Stories**:
- Sebagai PPK, saya ingin membuat periode kinerja tahun 2025
- Sebagai Admin HR, saya ingin mengubah status periode menjadi Aktif

### 3. Manajemen Tim

#### 3.1 Tim
- Membuat tim dengan nama dan deskripsi
- Menambah/menghapus anggota tim
- Menentukan ketua tim
- Mengaktifkan/menonaktifkan tim

**User Stories**:
- Sebagai Ketua Tim, saya ingin membuat tim baru dengan anggota
- Sebagai PPK, saya ingin melihat semua tim dalam organisasi

#### 3.2 Anggota Tim
- Menambah pegawai sebagai anggota tim
- Menentukan ketua tim (isKetua flag)
- Menghapus anggota dari tim
- Seorang pegawai bisa menjadi anggota di multiple tim

**User Stories**:
- Sebagai Ketua Tim, saya ingin menambah anggota baru ke tim
- Sebagai Pegawai, saya ingin melihat tim yang saya ikuti

### 4. Indikator Kinerja Utama (IKU)

#### 4.1 IKU
- Membuat IKU per periode kinerja
- IKU bisa untuk organisasi atau tim tertentu
- Mengatur target (dalam %)
- Status IKU (Draft, Diajukan, Disetujui, Revisi, Final)

**User Stories**:
- Sebagai PPK, saya ingin menetapkan IKU untuk tahun 2025
- Sebagai Ketua Tim, saya ingin melihat IKU yang harus dicapai tim saya

#### 4.2 IKU Hierarchy
- IKU → RKKetua (multiple)
- Setiap RKKetua harus aligned dengan IKU

### 5. Rencana Kinerja Ketua (RKKetua)

#### 5.1 RKKetua
- Rencana kinerja ketua tim berdasarkan IKU
- Membuat RKKetua per IKU dan Tim
- Status: Draft, Diajukan, Disetujui, Revisi, Final
- Hanya Ketua Tim dan PPK yang bisa membuat/edit

**User Stories**:
- Sebagai Ketua Tim, saya ingin membuat rencana kinerja tim berdasarkan IKU
- Sebagai PPK, saya ingin approve RKKetua dari ketua tim

#### 5.2 RKKetua Workflow
1. Ketua Tim membuat RKKetua (Draft)
2. Ketua Tim submit untuk approval (Diajukan)
3. PPK review dan approve (Disetujui) atau minta revisi (Revisi)
4. Ketua Tim revisi jika diperlukan
5. Setelah final, tidak bisa diubah (Final)

### 6. Proyek

#### 6.1 Proyek
- Proyek adalah pekerjaan yang harus dikerjakan untuk mencapai RKKetua
- Setiap proyek memiliki PIC (Penanggung Jawab) yang merupakan pegawai
- Status: Draft, Berjalan, Selesai, Dibatalkan
- Hanya Ketua Tim dan PPK yang bisa membuat/edit

**User Stories**:
- Sebagai Ketua Tim, saya ingin membuat proyek untuk mencapai RKKetua
- Sebagai PIC, saya ingin melihat proyek yang saya pimpin

#### 6.2 Proyek Hierarchy
- RKKetua → Proyek (multiple)
- Setiap Proyek memiliki PIC (Pegawai)

### 7. Rencana Kinerja Anggota (RKAnggota)

#### 7.1 RKAnggota
- Rencana kinerja anggota tim per proyek
- Setiap anggota tim yang terlibat dalam proyek memiliki RKAnggota
- Status: Draft, Diajukan, Disetujui, Revisi, Final

**User Stories**:
- Sebagai Ketua Tim, saya ingin membuat rencana kinerja untuk anggota tim
- Sebagai Pegawai, saya ingin melihat rencana kinerja saya

#### 7.2 RKAnggota Workflow
1. Ketua Tim membuat RKAnggota (Draft)
2. Ketua Tim submit untuk approval (Diajukan)
3. Atasan/PPK review dan approve (Disetujui) atau minta revisi (Revisi)
4. Ketua Tim revisi jika diperlukan
5. Setelah final, tidak bisa diubah (Final)

### 8. Indikator Kinerja Individu Anggota (IKIAnggota)

#### 8.1 IKIAnggota
- Indikator kinerja spesifik untuk setiap anggota
- Memiliki bobot (%) untuk kontribusi terhadap RKAnggota
- Total bobot per RKAnggota = 100%

**User Stories**:
- Sebagai Ketua Tim, saya ingin menetapkan indikator kinerja untuk anggota
- Sebagai Pegawai, saya ingin melihat indikator kinerja saya

#### 8.2 IKIAnggota Hierarchy
- RKAnggota → IKIAnggota (multiple)
- Setiap IKIAnggota memiliki bobot

### 9. Task Items

#### 9.1 Task Items
- Item pekerjaan spesifik untuk mencapai IKIAnggota
- Status: TODO, IN_PROGRESS, DONE, BLOCKED
- Dapat diupdate oleh pegawai yang bertanggung jawab

**User Stories**:
- Sebagai Pegawai, saya ingin membuat task untuk pekerjaan saya
- Sebagai Pegawai, saya ingin update status task saya
- Sebagai Ketua Tim, saya ingin melihat progress task anggota

#### 9.2 Task Workflow
1. Pegawai membuat task (TODO)
2. Pegawai mulai mengerjakan (IN_PROGRESS)
3. Pegawai selesai (DONE)
4. Jika ada hambatan (BLOCKED)

### 10. Penilaian Kinerja

#### 10.1 Penilaian
- Penilaian dilakukan pada akhir periode
- PPK/Atasan memberikan score untuk setiap IKIAnggota
- Score: 0-100
- Perhitungan otomatis nilai akhir berdasarkan bobot

**User Stories**:
- Sebagai PPK, saya ingin memberikan penilaian untuk kinerja pegawai
- Sebagai Pegawai, saya ingin melihat nilai kinerja saya

### 11. Laporan & Analytics

#### 11.1 Laporan Kinerja
- Laporan kinerja per pegawai
- Laporan kinerja per tim
- Laporan kinerja per organisasi
- Laporan pencapaian IKU

**User Stories**:
- Sebagai PPK, saya ingin melihat laporan kinerja organisasi
- Sebagai Ketua Tim, saya ingin melihat laporan kinerja tim

#### 11.2 Dashboard
- Dashboard untuk PPK (overview organisasi)
- Dashboard untuk Ketua Tim (overview tim)
- Dashboard untuk Pegawai (progress pribadi)

### 12. Audit Trail

#### 12.1 Activity Log
- Mencatat semua aktivitas pengguna
- Siapa, apa, kapan, perubahan apa
- Untuk audit dan compliance

**User Stories**:
- Sebagai Auditor, saya ingin melihat log semua aktivitas

## Non-Functional Requirements

### Performance
- Response time API < 500ms
- Page load time < 2s
- Support 1000+ concurrent users
- Database query optimization dengan indexing

### Security
- Authentication: NextAuth v5 dengan JWT
- Authorization: Role-based access control
- Input validation: Zod schemas
- SQL injection prevention: Prisma parameterized queries
- HTTPS required in production
- Password hashing: bcrypt

### Scalability
- Horizontal scaling dengan load balancer
- Database replication untuk high availability
- Caching strategy dengan Redis
- Pagination untuk large datasets

### Reliability
- 99.9% uptime SLA
- Automated backups
- Disaster recovery plan
- Error monitoring dan alerting

### Usability
- Responsive design (mobile, tablet, desktop)
- Intuitive UI/UX
- Accessibility (WCAG 2.1 AA)
- Multi-language support (future)

## Data Model

### Core Entities

```
Organization
├── UnitKerja (hierarchical)
├── Pegawai
├── PeriodeKinerja
├── Tim
│   └── AnggotaTim (M2M with Pegawai)
└── IKU
    └── RKKetua
        └── Proyek
            └── RKAnggota
                └── IKIAnggota
                    └── TaskItem
```

### Key Relationships

- Organization (1) → (N) UnitKerja
- Organization (1) → (N) Pegawai
- Organization (1) → (N) PeriodeKinerja
- Organization (1) → (N) Tim
- Organization (1) → (N) IKU
- PeriodeKinerja (1) → (N) IKU
- Tim (1) → (N) AnggotaTim
- Pegawai (1) → (N) AnggotaTim
- IKU (1) → (N) RKKetua
- RKKetua (1) → (N) Proyek
- Pegawai (1) → (N) Proyek (as PIC)
- Proyek (1) → (N) RKAnggota
- RKAnggota (1) → (N) IKIAnggota
- IKIAnggota (1) → (N) TaskItem

## API Specification

### Authentication
```
POST /api/auth/signin
POST /api/auth/signout
POST /api/auth/callback/credentials
```

### Organizations
```
GET    /api/v1/organizations
POST   /api/v1/organizations
GET    /api/v1/organizations/[id]
PATCH  /api/v1/organizations/[id]
DELETE /api/v1/organizations/[id]
```

### Tim
```
GET    /api/v1/tim
POST   /api/v1/tim
GET    /api/v1/tim/[id]
PATCH  /api/v1/tim/[id]
DELETE /api/v1/tim/[id]
GET    /api/v1/tim/[id]/anggota
POST   /api/v1/tim/[id]/anggota
DELETE /api/v1/tim/[id]/anggota/[anggotaId]
```

### IKU
```
GET    /api/v1/iku
POST   /api/v1/iku
GET    /api/v1/iku/[id]
PATCH  /api/v1/iku/[id]
DELETE /api/v1/iku/[id]
```

### RKKetua, Proyek, RKAnggota, IKIAnggota, TaskItem
Similar CRUD pattern for each resource.

## User Roles & Permissions

### PPK (Pejabat Penilai Kinerja)
- CRUD Organization, UnitKerja, Pegawai, PeriodeKinerja
- CRUD IKU, RKKetua, Proyek, RKAnggota, IKIAnggota, TaskItem
- Approve/Reject RK dan IKI
- Melakukan penilaian kinerja
- View all reports

### ADMIN_HR
- CRUD Pegawai, PeriodeKinerja
- View Organization, UnitKerja
- Manage user accounts
- View reports

### ATASAN
- CRUD RKKetua, Proyek (untuk tim mereka)
- CRUD RKAnggota, IKIAnggota, TaskItem (untuk tim mereka)
- Approve/Reject RK
- View team reports

### PEGAWAI
- View IKU, RKKetua, Proyek
- CRUD RKAnggota, IKIAnggota, TaskItem (milik sendiri)
- Update task status
- View personal performance

### AUDITOR
- Read-only access ke semua resources
- View all reports
- View audit trail

## Success Metrics

1. **Adoption Rate**: 80% pegawai menggunakan sistem dalam 3 bulan
2. **Data Accuracy**: 95% data kinerja terisi lengkap
3. **Process Efficiency**: Pengurangan 50% waktu proses penilaian
4. **User Satisfaction**: NPS score > 50
5. **System Uptime**: 99.9% availability

## Timeline & Milestones

### Phase 1: MVP (Months 1-2)
- Core features: Organization, Tim, IKU, RKKetua, Proyek
- Basic authentication & authorization
- Simple dashboard

### Phase 2: Enhancement (Months 3-4)
- RKAnggota, IKIAnggota, TaskItem
- Penilaian kinerja
- Reports & analytics

### Phase 3: Optimization (Months 5-6)
- Performance optimization
- Advanced analytics
- Mobile app
- Integration dengan sistem lain

## Constraints & Assumptions

### Constraints
- Budget terbatas
- Timeline ketat
- Skill team terbatas di beberapa area

### Assumptions
- Pengguna memiliki akses internet yang stabil
- Pengguna familiar dengan aplikasi web modern
- Data existing tersedia dalam format yang dapat diimpor
- Organisasi siap untuk change management

## Open Questions & Risks

### Questions
1. Apakah ada integrasi dengan sistem HRIS existing?
2. Bagaimana handling untuk pegawai yang pindah unit?
3. Apakah ada approval workflow yang lebih kompleks?

### Risks
1. **Adoption Risk**: Pengguna tidak mau menggunakan sistem
   - Mitigation: Training dan support yang baik
2. **Data Quality Risk**: Data tidak lengkap atau tidak akurat
   - Mitigation: Validasi input dan audit trail
3. **Performance Risk**: Sistem lambat dengan data besar
   - Mitigation: Optimization dan caching strategy
4. **Security Risk**: Data kinerja sensitif
   - Mitigation: Strong authentication dan encryption

## Future Enhancements

1. **Mobile App**: Native iOS/Android app
2. **Advanced Analytics**: ML-based performance prediction
3. **Integration**: HRIS, payroll, attendance systems
4. **Workflow Automation**: Automated approval workflows
5. **Multi-language**: Support bahasa lokal
6. **Offline Mode**: Work offline dengan sync
7. **Export**: Export ke Excel, PDF
8. **Notification**: Email/SMS notifications

## Glossary

- **IKU**: Indikator Kinerja Utama - target kinerja organisasi
- **RK**: Rencana Kinerja - rencana untuk mencapai target
- **IKI**: Indikator Kinerja Individu - target kinerja individu
- **RKKetua**: Rencana Kinerja Ketua Tim
- **RKAnggota**: Rencana Kinerja Anggota Tim
- **IKIAnggota**: Indikator Kinerja Individu Anggota
- **PIC**: Penanggung Jawab (Project In Charge)
- **PPK**: Pejabat Penilai Kinerja
- **ASN**: Aparatur Sipil Negara
- **Soft Delete**: Menandai data sebagai deleted tanpa benar-benar menghapus
