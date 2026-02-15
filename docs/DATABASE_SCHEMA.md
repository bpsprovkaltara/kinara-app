# Database Schema Visualization

## Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Account : "has"
    User ||--o{ Session : "has"
    User ||--o| Pegawai : "is"
    User ||--o{ OrganizationMember : "has"
    User ||--o{ Organization : "creates"
    User ||--o{ UnitKerja : "creates"
    User ||--o{ PeriodeKinerja : "creates"
    User ||--o{ RencanaKinerjaPimpinan : "leads"
    User ||--o{ RencanaKinerjaPimpinan : "approves"
    User ||--o{ Pegawai : "supervises"
    User ||--o{ UnitKerja : "heads"
    User ||--o{ ActivityLog : "performs"

    Organization ||--o{ OrganizationMember : "has"
    Organization ||--o{ UnitKerja : "has"
    Organization ||--o{ Pegawai : "has"
    Organization ||--o{ PeriodeKinerja : "has"
    Organization ||--o{ ActivityLog : "tracks"

    UnitKerja ||--o{ UnitKerja : "parent-child"
    UnitKerja ||--o{ Pegawai : "employs"
    UnitKerja ||--o{ RencanaKinerjaPimpinan : "has"

    PeriodeKinerja ||--o{ RencanaKinerjaPimpinan : "contains"

    RencanaKinerjaPimpinan ||--o{ IKIPimpinan : "has"

    IKIPimpinan ||--o{ TargetAspek : "has"

    User {
        string id PK
        string email UK
        string password
        string name
        datetime emailVerified
        string image
        boolean isActive
        datetime createdAt
        datetime updatedAt
        datetime deletedAt
    }

    Account {
        string id PK
        string userId FK
        string type
        string provider
        string providerAccountId
        string refresh_token
        string access_token
    }

    Session {
        string id PK
        string sessionToken UK
        string userId FK
        datetime expires
    }

    Organization {
        string id PK
        string name
        string slug UK
        string logo
        string address
        string phone
        string email
        string timezone
        string createdById FK
    }

    OrganizationMember {
        string id PK
        string organizationId FK
        string userId FK
        enum role
        boolean isActive
    }

    UnitKerja {
        string id PK
        string organizationId FK
        string parentId FK
        string name
        string code
        string kepalaId FK
        int level
        float sortOrder
        string createdById FK
    }

    Pegawai {
        string id PK
        string userId FK "UK"
        string organizationId FK
        string unitKerjaId FK
        string nip UK
        string namaLengkap
        string jabatan
        enum jenisJabatan
        string golongan
        string eselon
        string atasanId FK
        date tanggalMasuk
        enum status
        string foto
    }

    PeriodeKinerja {
        string id PK
        string organizationId FK
        string name
        int year
        string jenis
        date startDate
        date endDate
        enum status
        boolean isActive
        string createdById FK
    }

    RencanaKinerjaPimpinan {
        string id PK
        string organizationId FK
        string periodeId FK
        string pimpinanId FK
        string unitKerjaId FK
        text visi
        text misi
        text description
        enum status
        float sortOrder
        string approvedById FK
        datetime approvedAt
    }

    IKIPimpinan {
        string id PK
        string rencanaKinerjaId FK
        string code
        string name
        text description
        enum perspektif
        decimal bobot
        float sortOrder
    }

    TargetAspek {
        string id PK
        string ikiPimpinanId FK
        enum aspek
        decimal targetValue
        string satuan
        string description
    }

    ActivityLog {
        string id PK
        string organizationId FK
        string entityType
        string entityId
        string actorId FK
        string verb
        string field
        text oldValue
        text newValue
        text comment
        json metadata
        float epoch
    }
```

## Penjelasan Struktur Database

### 1. Authentication & User Management

#### User
- **Fungsi**: Pengguna sistem dengan autentikasi
- **Key Fields**:
  - `email` (unique)
  - `password` (bcrypt hashed)
  - `isActive` untuk status aktif/nonaktif
- **Relasi**: Central entity yang terhubung ke hampir semua tabel

#### Account
- **Fungsi**: OAuth accounts (Google, GitHub, dll)
- **Key Fields**: `provider`, `providerAccountId`
- **Cascade Delete**: Terhapus otomatis jika User dihapus

#### Session
- **Fungsi**: Session management untuk autentikasi
- **Key Fields**: `sessionToken` (unique)
- **Cascade Delete**: Terhapus otomatis jika User dihapus

### 2. Organization & Employee Management

#### Organization
- **Fungsi**: Organisasi/instansi tempat pegawai bekerja
- **Key Fields**:
  - `slug` (unique identifier)
  - `timezone` (default: Asia/Jakarta)
- **Soft Delete**: Menggunakan `deletedAt`

#### OrganizationMember
- **Fungsi**: Keanggotaan user dalam organisasi dengan role
- **Roles**:
  - `PPK` (Pejabat Penilai Kinerja) - Level 30
  - `ADMIN_HR` (Admin Kepegawaian) - Level 25
  - `ATASAN` (Atasan/Penilai) - Level 20
  - `PEGAWAI` (Pegawai) - Level 15
  - `AUDITOR` (Auditor/Viewer) - Level 10
- **Unique Constraint**: (organizationId, userId, deletedAt)

#### UnitKerja
- **Fungsi**: Unit kerja organisasi dengan struktur hierarki
- **Key Fields**:
  - `level`: 1=Eselon I, 2=Eselon II, dst
  - `parentId`: Untuk hierarki parent-child
  - `kepalaId`: Kepala unit kerja (User)
  - `sortOrder`: Untuk pengurutan tampilan
- **Self-Referential**: Unit kerja dapat memiliki parent unit kerja
- **Unique Constraint**: (organizationId, code, deletedAt)

#### Pegawai
- **Fungsi**: Data kepegawaian lengkap
- **Key Fields**:
  - `nip` (unique) - Nomor Induk Pegawai
  - `jenisJabatan`: JPT, ADMINISTRATOR, PENGAWAS, PELAKSANA, FUNGSIONAL
  - `golongan`: III/a, III/b, IV/a, dst
  - `eselon`: Untuk jabatan struktural
  - `atasanId`: Atasan langsung (User)
- **Status**: AKTIF, CUTI, PENSIUN, PINDAH, NON_AKTIF
- **Relasi 1:1**: Setiap Pegawai terhubung ke 1 User

### 3. Performance Management

#### PeriodeKinerja
- **Fungsi**: Periode penilaian kinerja (tahunan)
- **Key Fields**:
  - `year`: Tahun periode
  - `jenis`: Default "TAHUNAN"
  - `isActive`: Hanya 1 periode yang bisa aktif
- **Status Workflow**:
  1. `DRAFT` - Sedang disusun
  2. `AKTIF` - Periode berjalan
  3. `PENILAIAN` - Masa penilaian
  4. `SELESAI` - Selesai dinilai
  5. `LOCKED` - Terkunci, tidak bisa diubah
- **Unique Constraint**: (organizationId, year, deletedAt)

#### RencanaKinerjaPimpinan
- **Fungsi**: Rencana kinerja pimpinan dengan visi & misi
- **Key Fields**:
  - `visi`, `misi`, `description`
  - `pimpinanId`: User yang bertindak sebagai pimpinan
  - `unitKerjaId`: Unit kerja terkait (optional)
  - `approvedById`, `approvedAt`: Untuk approval workflow
- **Status Workflow**:
  1. `DRAFT` - Sedang disusun
  2. `DIAJUKAN` - Menunggu approval
  3. `DISETUJUI` - Sudah disetujui
  4. `REVISI` - Perlu revisi
  5. `FINAL` - Final, tidak bisa diubah
- **Unique Constraint**: (periodeId, pimpinanId, deletedAt)

#### IKIPimpinan
- **Fungsi**: Indikator Kinerja Individu (IKI) untuk pimpinan
- **Key Fields**:
  - `code`: "IKI-01", "IKI-02", dst
  - `bobot`: Persentase (0-100)
  - `sortOrder`: Untuk pengurutan
- **Perspektif** (Balanced Scorecard):
  1. `PENERIMA_LAYANAN` - Customer/Service Recipient Perspective
  2. `PROSES_BISNIS` - Internal Process Perspective
  3. `PENGUATAN_INTERNAL` - Learning & Growth Perspective
  4. `ANGGARAN` - Financial Perspective
- **Unique Constraint**: (rencanaKinerjaId, code, deletedAt)

#### TargetAspek
- **Fungsi**: Target untuk setiap IKI dengan 4 aspek pengukuran
- **Aspek Target**:
  1. `KUANTITAS` - Quantity (jumlah output)
  2. `KUALITAS` - Quality (standar mutu)
  3. `WAKTU` - Time (deadline/durasi)
  4. `BIAYA` - Cost (anggaran)
- **Key Fields**:
  - `targetValue`: Nilai target (numeric)
  - `satuan`: Unit pengukuran (%, dokumen, hari, rupiah, kegiatan)
- **Unique Constraint**: (ikiPimpinanId, aspek, deletedAt)

### 4. Audit Trail

#### ActivityLog
- **Fungsi**: Mencatat semua aktivitas untuk audit trail
- **Key Fields**:
  - `entityType`: Jenis entitas ("rk_pimpinan", "iki_pimpinan", dll)
  - `entityId`: ID dari entitas yang diubah
  - `actorId`: User yang melakukan aksi
  - `verb`: Jenis aksi (created, updated, deleted, approved, rejected)
  - `field`: Field yang diubah (optional)
  - `oldValue`, `newValue`: Nilai lama dan baru
  - `epoch`: Unix timestamp untuk ordering
- **Indexes**:
  - (organizationId, entityType, entityId)
  - (actorId)
  - (createdAt)

## Key Design Patterns

### 1. Soft Delete
Semua tabel utama menggunakan `deletedAt` untuk soft delete, memungkinkan recovery data.

### 2. Audit Trail
- `createdAt`, `updatedAt`: Timestamp otomatis
- `createdById`: Siapa yang membuat record
- `ActivityLog`: Detailed audit trail untuk perubahan penting

### 3. Cascade Delete
- Account, Session: Cascade delete dengan User
- OrganizationMember: Cascade delete dengan Organization dan User
- Relasi lainnya: Preserve data dengan restrict/set null

### 4. Unique Constraints
Menggunakan composite unique constraints dengan `deletedAt` untuk mendukung soft delete:
- Contoh: `@@unique([organizationId, code, deletedAt])`

### 5. Sorting & Ordering
- `sortOrder` (Float): Untuk pengurutan custom yang flexible
- Default value: 65535 (bisa diubah sesuai kebutuhan)

## Relationship Summary

### User sebagai Central Entity
- **1:1** dengan Pegawai
- **1:N** dengan Account, Session, OrganizationMember
- **1:N** sebagai creator (Organization, UnitKerja, PeriodeKinerja)
- **1:N** sebagai leader/approver (RencanaKinerjaPimpinan)
- **1:N** sebagai supervisor (Pegawai.atasan, UnitKerja.kepala)

### Organization sebagai Root
- **1:N** dengan semua entitas utama kecuali User
- Semua data terisolasi per organization (multi-tenant ready)

### Hierarchical Structures
1. **UnitKerja**: Self-referential hierarchy (parent-child)
2. **Pegawai**: Hierarchy through atasan (User)

### Performance Management Flow
```
Organization → PeriodeKinerja → RencanaKinerjaPimpinan → IKIPimpinan → TargetAspek
                                         ↓
                                    UnitKerja
                                         ↓
                                      User (Pimpinan)
```

## Enums Reference

### OrganizationRole
- PPK (30)
- ADMIN_HR (25)
- ATASAN (20)
- PEGAWAI (15)
- AUDITOR (10)

### JenisJabatan
- JPT (Jabatan Pimpinan Tinggi)
- ADMINISTRATOR
- PENGAWAS
- PELAKSANA
- FUNGSIONAL

### StatusPegawai
- AKTIF
- CUTI
- PENSIUN
- PINDAH
- NON_AKTIF

### PeriodeStatus
- DRAFT
- AKTIF
- PENILAIAN
- SELESAI
- LOCKED

### RKStatus
- DRAFT
- DIAJUKAN
- DISETUJUI
- REVISI
- FINAL

### PerspektifIKI
- PENERIMA_LAYANAN
- PROSES_BISNIS
- PENGUATAN_INTERNAL
- ANGGARAN

### AspekTarget
- KUANTITAS
- KUALITAS
- WAKTU
- BIAYA
