# PRD: Sistem Manajemen Kinerja ASN (e-Kinerja SKP)

> **Product Requirements Document**
> Versi: 1.0.0
> Tanggal: 10 Februari 2026
> Status: Draft
> Penulis: Tim Pengembang

---

## Daftar Isi

1. [Ringkasan Eksekutif](#1-ringkasan-eksekutif)
2. [Latar Belakang & Masalah](#2-latar-belakang--masalah)
3. [Tujuan Produk](#3-tujuan-produk)
4. [User Persona & Role](#4-user-persona--role)
5. [Struktur Hierarki SKP](#5-struktur-hierarki-skp)
6. [Fitur Utama](#6-fitur-utama)
7. [Fitur Terinspirasi dari Plane](#7-fitur-terinspirasi-dari-plane)
8. [Data Model](#8-data-model)
9. [Alur Kerja (Workflows)](#9-alur-kerja-workflows)
10. [API Design](#10-api-design)
11. [Arsitektur Sistem](#11-arsitektur-sistem)
12. [Tech Stack](#12-tech-stack)
13. [UI/UX Requirements](#13-uiux-requirements)
14. [Keamanan & Compliance](#14-keamanan--compliance)
15. [Non-Functional Requirements](#15-non-functional-requirements)
16. [Roadmap & Milestone](#16-roadmap--milestone)
17. [Risiko & Mitigasi](#17-risiko--mitigasi)
18. [Glosarium](#18-glosarium)

---

## 1. Ringkasan Eksekutif

### 1.1 Apa Ini?

Sistem Manajemen Kinerja ASN (selanjutnya disebut **e-Kinerja SKP**) adalah aplikasi web untuk mengelola Sasaran Kinerja Pegawai (SKP) Aparatur Sipil Negara sesuai PermenPANRB No. 6 Tahun 2022. Aplikasi ini mendigitalisasi seluruh siklus manajemen kinerja: perencanaan, pelaksanaan, pemantauan, pembinaan, dan penilaian.

### 1.2 Untuk Siapa?

Seluruh pegawai ASN (PNS & PPPK) pada instansi pemerintah, meliputi:
- Pejabat Pimpinan Tinggi / Ketua / Kepala Dinas
- Pejabat Administrator (Kepala Bidang)
- Pejabat Pengawas (Kepala Seksi)
- Pelaksana / Staf

### 1.3 Mengapa Dibutuhkan?

- Proses SKP manual (spreadsheet/dokumen) rawan kesalahan dan tidak efisien
- Sulit memantau progres kinerja secara real-time
- Cascading target dari pimpinan ke bawahan tidak terstruktur
- Pelaporan capaian memakan waktu dan sering terlambat
- Tidak ada audit trail perubahan yang memadai

### 1.4 Nilai Utama

| Nilai | Deskripsi |
|-------|-----------|
| **Efisiensi** | Otomasi perhitungan capaian dan cascading target |
| **Transparansi** | Seluruh pihak bisa memantau progres kinerja |
| **Akuntabilitas** | Audit trail lengkap setiap perubahan |
| **Kepatuhan** | Sesuai regulasi PermenPANRB |
| **Real-time** | Dashboard dan notifikasi real-time |

---

## 2. Latar Belakang & Masalah

### 2.1 Regulasi Terkait

- **PP No. 30 Tahun 2019** tentang Penilaian Kinerja PNS
- **PermenPANRB No. 6 Tahun 2022** tentang Pengelolaan Kinerja Pegawai ASN
- **PermenPANRB No. 1 Tahun 2023** tentang Jabatan Fungsional
- **PerBKN No. 3 Tahun 2023** tentang Petunjuk Teknis Penilaian Kinerja PNS

### 2.2 Masalah Saat Ini

| No | Masalah | Dampak |
|----|---------|--------|
| 1 | Penyusunan SKP manual via Excel | Waktu 2-3 hari per pegawai per periode |
| 2 | Cascading target tidak otomatis | Target atas-bawah sering tidak sinkron |
| 3 | Pelaporan capaian bulanan terlambat | Evaluasi tengah tahun tidak akurat |
| 4 | Tidak ada tracking progres real-time | Pimpinan sulit mengambil keputusan cepat |
| 5 | Dokumen bukti dukung tercecer | Kesulitan saat verifikasi dan audit |
| 6 | Perhitungan capaian manual | Rawan kesalahan hitung |
| 7 | Tidak ada riwayat perubahan | Dispute sulit diselesaikan |

### 2.3 Solusi yang Ditawarkan

Aplikasi web terintegrasi yang:
- Mendigitalisasi seluruh siklus SKP
- Mengautomasi cascading target dan perhitungan capaian
- Menyediakan dashboard real-time untuk semua level
- Menyimpan bukti dukung terpusat
- Mencatat audit trail setiap perubahan
- Menghasilkan laporan sesuai format BKN

---

## 3. Tujuan Produk

### 3.1 Tujuan Bisnis

| ID | Tujuan | Metrik Keberhasilan | Target |
|----|--------|---------------------|--------|
| B1 | Efisiensi penyusunan SKP | Waktu penyusunan SKP per pegawai | Turun 70% (dari 3 hari ke < 1 hari) |
| B2 | Akurasi perhitungan | Error rate perhitungan capaian | < 0.1% |
| B3 | Kepatuhan pelaporan | Persentase pegawai yang melaporkan tepat waktu | > 95% |
| B4 | Transparansi kinerja | Akses real-time ke dashboard kinerja | 100% stakeholder |
| B5 | Penghematan biaya | Biaya operasional pengelolaan kinerja | Turun 50% |

### 3.2 Tujuan Pengguna

| ID | Tujuan | Persona |
|----|--------|---------|
| U1 | Menyusun SKP dengan mudah dan cepat | Semua pegawai |
| U2 | Memantau progres tim secara real-time | Pimpinan |
| U3 | Melaporkan capaian dengan bukti dukung | Pelaksana |
| U4 | Memverifikasi dan menyetujui capaian | Atasan langsung |
| U5 | Menghasilkan laporan kinerja otomatis | Admin/HR |

---

## 4. User Persona & Role

### 4.1 Hierarki Role

```
Instance Admin (Super Admin)
  └── Organisasi (Instansi)
        ├── Admin Organisasi (Admin Kepegawaian/HR)
        │
        ├── Pejabat Penilai Kinerja (PPK)
        │   └── Biasanya Kepala Dinas/Ketua
        │
        ├── Atasan Langsung / Pejabat Penilai
        │   └── Kepala Bidang, Kepala Seksi
        │
        ├── Pegawai (ASN)
        │   └── Pelaksana / Staf
        │
        └── Viewer (Inspektorat/Auditor)
```

### 4.2 Detail Persona

#### **Persona 1: Pejabat Penilai Kinerja (PPK) / Ketua**

| Atribut | Deskripsi |
|---------|-----------|
| **Jabatan** | Kepala Dinas / Pimpinan Tinggi |
| **Tanggung Jawab** | Menetapkan Rencana Kinerja organisasi, menyetujui SKP seluruh pegawai |
| **Kebutuhan** | Dashboard overview kinerja seluruh organisasi, approval workflow |
| **Pain Point** | Sulit memantau kinerja 100+ pegawai secara bersamaan |
| **Goal** | Melihat capaian kinerja organisasi secara menyeluruh dalam satu layar |

#### **Persona 2: Atasan Langsung / Pejabat Penilai**

| Atribut | Deskripsi |
|---------|-----------|
| **Jabatan** | Kepala Bidang / Kepala Seksi |
| **Tanggung Jawab** | Menilai kinerja bawahan langsung, memberikan coaching |
| **Kebutuhan** | View tim, tracking progres bawahan, form penilaian |
| **Pain Point** | Mengelola SKP 10-20 bawahan secara bersamaan |
| **Goal** | Menilai kinerja bawahan secara objektif dengan data yang akurat |

#### **Persona 3: Pegawai / Pelaksana**

| Atribut | Deskripsi |
|---------|-----------|
| **Jabatan** | Staf / Pelaksana / Fungsional |
| **Tanggung Jawab** | Mengisi SKP, melaporkan capaian, mengupload bukti dukung |
| **Kebutuhan** | Form pengisian yang mudah, reminder deadline, upload dokumen |
| **Pain Point** | Format SKP yang rumit, lupa deadline pelaporan |
| **Goal** | Mengisi dan melaporkan capaian kinerja dengan cepat dan mudah |

#### **Persona 4: Admin Kepegawaian (HR)**

| Atribut | Deskripsi |
|---------|-----------|
| **Jabatan** | Staff Sub Bagian Kepegawaian |
| **Tanggung Jawab** | Mengelola data pegawai, generate laporan, memastikan compliance |
| **Kebutuhan** | Export data, bulk operations, monitoring completion rate |
| **Pain Point** | Mengumpulkan SKP dari ratusan pegawai secara manual |
| **Goal** | Mengelola SKP seluruh pegawai secara terpusat dan efisien |

#### **Persona 5: Auditor / Inspektorat**

| Atribut | Deskripsi |
|---------|-----------|
| **Jabatan** | Auditor Internal / Inspektorat |
| **Tanggung Jawab** | Audit kepatuhan proses kinerja |
| **Kebutuhan** | Read-only access, audit trail, laporan kepatuhan |
| **Pain Point** | Tidak ada jejak digital perubahan SKP |
| **Goal** | Memverifikasi integritas proses penilaian kinerja |

### 4.3 Permission Matrix

| Fitur | PPK | Atasan | Pegawai | Admin HR | Auditor |
|-------|-----|--------|---------|----------|---------|
| **Rencana Kinerja** |
| Buat RK organisasi | ✅ | ❌ | ❌ | ❌ | ❌ |
| Buat RK unit/bidang | ✅ | ✅ | ❌ | ❌ | ❌ |
| Buat RK individu | ❌ | ❌ | ✅ | ❌ | ❌ |
| Lihat semua RK | ✅ | ✅* | ✅** | ✅ | ✅ |
| **IKI & Target** |
| Tetapkan IKI organisasi | ✅ | ❌ | ❌ | ❌ | ❌ |
| Tetapkan IKI unit | ✅ | ✅ | ❌ | ❌ | ❌ |
| Tetapkan IKI individu | ❌ | ✅ | ✅*** | ❌ | ❌ |
| **Proyek & Item Pekerjaan** |
| Buat proyek | ✅ | ✅ | ❌ | ❌ | ❌ |
| Buat item pekerjaan | ✅ | ✅ | ✅ | ❌ | ❌ |
| Assign pelaksana | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Capaian & Pelaporan** |
| Input capaian sendiri | ❌ | ✅ | ✅ | ❌ | ❌ |
| Upload bukti dukung | ❌ | ✅ | ✅ | ❌ | ❌ |
| Verifikasi capaian | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Penilaian** |
| Menilai bawahan | ✅ | ✅ | ❌ | ❌ | ❌ |
| Lihat nilai sendiri | ✅ | ✅ | ✅ | ❌ | ❌ |
| Approve penilaian | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Admin & Laporan** |
| Manage user | ❌ | ❌ | ❌ | ✅ | ❌ |
| Export laporan | ✅ | ✅ | ❌ | ✅ | ✅ |
| View audit trail | ✅ | ❌ | ❌ | ✅ | ✅ |
| Konfigurasi sistem | ❌ | ❌ | ❌ | ✅ | ❌ |

<sub>* Atasan hanya lihat RK bawahannya</sub>
<sub>** Pegawai hanya lihat RK sendiri dan RK atasan (untuk cascading)</sub>
<sub>*** Pegawai bisa mengusulkan IKI, tetap perlu persetujuan atasan</sub>

---

## 5. Struktur Hierarki SKP

### 5.1 Cascading Kinerja

```
┌──────────────────────────────────────────────────────────────────────┐
│  LEVEL ORGANISASI                                                     │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │  Rencana Kinerja (RK) Ketua/Pimpinan                          │  │
│  │  ├── IKI 1: "Meningkatkan Kualitas Pelayanan Publik"          │  │
│  │  │   ├── Target: Indeks Kepuasan 90%                          │  │
│  │  │   └── Aspek: Kuantitas, Kualitas, Waktu, Biaya             │  │
│  │  ├── IKI 2: "Menurunkan Angka Kemiskinan"                     │  │
│  │  │   └── Target: Turun 2% dari tahun sebelumnya               │  │
│  │  └── IKI N...                                                  │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                          │ cascading                                  │
│                          ▼                                            │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │  Proyek / Program Kerja                                        │  │
│  │  ├── Nama: "Program Peningkatan Pelayanan Terpadu"            │  │
│  │  ├── PIC: Kepala Bidang Pelayanan                             │  │
│  │  ├── Timeline: Jan 2026 - Des 2026                            │  │
│  │  └── Linked IKI: IKI 1 Ketua                                  │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                          │ breakdown                                  │
│                          ▼                                            │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │  Rencana Kinerja (RK) Anggota / Bawahan                       │  │
│  │  ├── Pegawai: Ahmad (Staf Pelayanan)                          │  │
│  │  ├── IKI 1: "Menyelesaikan pengaduan masyarakat"              │  │
│  │  │   └── Target: 200 pengaduan/bulan, kualitas 95%            │  │
│  │  └── Linked to: Proyek "Peningkatan Pelayanan"                │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                          │ detail                                     │
│                          ▼                                            │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │  Item Pekerjaan                                                │  │
│  │  ├── "Menangani pengaduan via helpdesk"                        │  │
│  │  │   ├── Pelaksana: Ahmad                                     │  │
│  │  │   ├── Target: 100 tiket/bulan                              │  │
│  │  │   └── Status: In Progress                                  │  │
│  │  ├── "Menangani pengaduan via email"                           │  │
│  │  │   ├── Pelaksana: Ahmad                                     │  │
│  │  │   ├── Target: 100 tiket/bulan                              │  │
│  │  │   └── Status: In Progress                                  │  │
│  │  └── Capaian:                                                  │  │
│  │      ├── Realisasi: 185 tiket (Januari)                       │  │
│  │      ├── Bukti: [Screenshot, Laporan]                         │  │
│  │      └── Persentase: 92.5%                                    │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

### 5.2 Relasi Antar Entitas

```
Organisasi (1)
  │
  ├── Periode Kinerja (N)                    # Tahunan
  │     │
  │     ├── RK Pimpinan (1 per Periode)
  │     │     │
  │     │     ├── IKI Pimpinan (N)
  │     │     │     ├── Target Aspek (N)     # Kuantitas, Kualitas, Waktu, Biaya
  │     │     │     └── Capaian Pimpinan (N) # Per bulan
  │     │     │
  │     │     └── Proyek (N)
  │     │           ├── PIC (1 User)
  │     │           ├── Timeline
  │     │           ├── Linked IKI Pimpinan (N)
  │     │           │
  │     │           └── RK Anggota (N)
  │     │                 ├── Pegawai (1 User)
  │     │                 ├── Atasan Penilai (1 User)
  │     │                 │
  │     │                 ├── IKI Anggota (N)
  │     │                 │     ├── Target Aspek (N)
  │     │                 │     ├── Linked IKI Pimpinan (FK)
  │     │                 │     └── Capaian IKI (N)
  │     │                 │
  │     │                 └── Item Pekerjaan (N)
  │     │                       ├── Pelaksana (N Users)
  │     │                       ├── Target Item
  │     │                       ├── Status Workflow
  │     │                       ├── Capaian Item (N)
  │     │                       │     ├── Realisasi
  │     │                       │     ├── Bukti Dukung (N Files)
  │     │                       │     └── Keterangan
  │     │                       └── Activity Log (N)
  │     │
  │     └── Penilaian Kinerja (N)
  │           ├── Pegawai (1 User)
  │           ├── Penilai (1 User)
  │           ├── Nilai SKP
  │           ├── Nilai Perilaku Kerja
  │           ├── Predikat Kinerja
  │           └── Status Approval
  │
  ├── Unit Kerja (N)                         # Bidang, Seksi
  │     ├── Kepala Unit (1 User)
  │     └── Anggota (N Users)
  │
  └── Pegawai (N)
        ├── Profil (NIP, Jabatan, Golongan)
        ├── Unit Kerja (FK)
        ├── Atasan Langsung (FK User)
        └── Role Sistem
```

---

## 6. Fitur Utama

### 6.1 Modul Perencanaan Kinerja

#### F1: Manajemen Periode Kinerja

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Membuat dan mengelola periode penilaian kinerja tahunan |
| **Aktor** | Admin HR |
| **Input** | Nama periode, tanggal mulai, tanggal selesai, tahun |
| **Output** | Periode aktif yang menjadi konteks seluruh aktivitas SKP |
| **Aturan Bisnis** | - Hanya 1 periode aktif pada satu waktu<br>- Periode tidak bisa overlap<br>- Evaluasi dilakukan bulanan dan tahunan<br>- Periode bisa dikunci setelah penilaian selesai |

#### F2: Rencana Kinerja (RK) Pimpinan

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Pimpinan menyusun Rencana Kinerja organisasi |
| **Aktor** | PPK / Ketua |
| **Input** | Rencana Strategis, Sasaran Kinerja, IKI, Target per aspek |
| **Output** | Dokumen RK Pimpinan yang menjadi dasar cascading |
| **Aturan Bisnis** | - Minimal 1 IKI per RK<br>- Setiap IKI harus punya minimal 1 target aspek<br>- RK harus di-approve oleh atasan PPK (jika ada) |

#### F3: Indikator Kinerja Individu (IKI) & Target

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Mendefinisikan indikator terukur beserta target pencapaian |
| **Aktor** | PPK, Atasan, Pegawai |
| **Input** | Nama IKI, deskripsi, aspek target (kuantitas/kualitas/waktu/biaya), nilai target, satuan |
| **Output** | IKI terdefinisi dengan target terukur |
| **Aspek Target** | - **Kuantitas**: Jumlah output (angka, persentase)<br>- **Kualitas**: Standar mutu (rating, persentase keberhasilan)<br>- **Waktu**: Durasi penyelesaian (hari, minggu, bulan)<br>- **Biaya**: Efisiensi anggaran (nominal, persentase) |

#### F4: Manajemen Proyek / Program Kerja

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Membuat proyek/program sebagai wadah pelaksanaan IKI |
| **Aktor** | PPK, Atasan |
| **Input** | Nama proyek, deskripsi, PIC, timeline, linked IKI |
| **Output** | Proyek terdefinisi dengan PIC dan timeline |
| **Aturan Bisnis** | - Setiap proyek harus linked minimal ke 1 IKI<br>- PIC harus dari daftar pegawai organisasi<br>- Timeline proyek harus dalam rentang periode kinerja |

#### F5: Rencana Kinerja (RK) Anggota

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Pegawai menyusun RK berdasarkan cascading dari atasan |
| **Aktor** | Pegawai, diverifikasi oleh Atasan |
| **Input** | IKI individu (cascaded dari IKI pimpinan/proyek), target individu |
| **Output** | RK Anggota yang terintegrasi dengan RK Pimpinan |
| **Aturan Bisnis** | - IKI anggota harus linked ke IKI atasan atau proyek<br>- Target anggota harus berkontribusi terhadap target atasan<br>- RK harus di-approve oleh atasan langsung |

#### F6: Item Pekerjaan

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Breakdown IKI menjadi tugas-tugas spesifik yang terukur |
| **Aktor** | Atasan, Pegawai |
| **Input** | Nama tugas, deskripsi, pelaksana, target, deadline, prioritas, jenis (Tugas Pokok / Kegiatan Tambahan) |
| **Output** | Daftar tugas dengan assignment dan tracking status |
| **Aturan Bisnis** | - Setiap item harus linked ke minimal 1 IKI<br>- Bisa memiliki sub-items (hierarki)<br>- **Pegawai dapat menambahkan kegiatan tambahan sendiri** (di luar tugas yang di-assign atasan)<br>- Kegiatan tambahan tetap harus di-approve atasan<br>- Status mengikuti workflow: Belum Mulai → Proses → Selesai → Diverifikasi |

### 6.2 Modul Pelaksanaan & Pemantauan

#### F7: Pelaporan Capaian

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Pegawai melaporkan realisasi capaian secara berkala |
| **Aktor** | Pegawai |
| **Input** | Realisasi (angka), keterangan, bukti dukung (file), tanggal capaian |
| **Output** | Record capaian dengan perhitungan persentase otomatis |
| **Frekuensi** | Harian / Mingguan / Bulanan (konfigurabel) |
| **Aturan Bisnis** | - Persentase capaian = (Realisasi / Target) × 100%<br>- Capaian > 120% di-cap pada 120% (atau konfigurabel)<br>- Harus disertai bukti dukung untuk capaian > threshold |

#### F8: Upload Bukti Dukung

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Mengunggah dokumen pendukung sebagai bukti capaian |
| **Aktor** | Pegawai |
| **Format** | PDF, DOC/DOCX, XLS/XLSX, JPG/PNG, ZIP |
| **Ukuran Maks** | 10 MB per file, 50 MB per capaian |
| **Fitur** | - Preview dokumen inline<br>- Multiple upload<br>- Metadata (nama, keterangan, tanggal)<br>- Pengelompokan per capaian |

#### F9: Dashboard Pemantauan Real-time

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Dashboard interaktif untuk memantau kinerja |
| **Aktor** | Semua role (konten disesuaikan) |
| **Widget** | - Progress IKI (bar chart / radial)<br>- Status item pekerjaan (pie chart)<br>- Timeline proyek (Gantt chart)<br>- Ranking kinerja unit<br>- Notifikasi & reminder<br>- Quick actions |

#### F10: Tracking Status & Workflow

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Melacak status setiap item pekerjaan melalui workflow |
| **Status** | Belum Mulai → Dalam Proses → Selesai → Diverifikasi → Ditolak (rollback) |
| **View** | List, Kanban Board, Spreadsheet, Calendar, Gantt Chart |
| **Fitur** | - Drag-and-drop status change (Kanban)<br>- Filter & sort multi-dimensi<br>- Bulk status update<br>- Color coding per status |

### 6.3 Modul Penilaian

#### F11: Penilaian SKP

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Atasan menilai capaian SKP bawahan |
| **Aktor** | Atasan Langsung |
| **Komponen** | - Penilaian per IKI (berdasarkan realisasi vs target)<br>- Rating per aspek (kuantitas, kualitas, waktu, biaya)<br>- Catatan penilaian |
| **Skala** | Sesuai PermenPANRB (kualitatif dan kuantitatif) |
| **Aturan Bisnis** | - Nilai SKP = rata-rata tertimbang semua IKI<br>- Bobot IKI bisa dikustomisasi<br>- Nilai dihitung otomatis dari capaian, bisa di-override oleh penilai |

#### F12: Penilaian Perilaku Kerja

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Penilaian aspek perilaku kerja pegawai |
| **Aktor** | Atasan Langsung, Peer (opsional) |
| **Aspek** | - Orientasi Pelayanan<br>- Komitmen<br>- Inisiatif Kerja<br>- Kerja Sama<br>- Kepemimpinan (untuk jabatan struktural) |
| **Skala** | Di Bawah Ekspektasi / Sesuai Ekspektasi / Di Atas Ekspektasi |

#### F13: Predikat Kinerja

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Penentuan predikat akhir kinerja pegawai |
| **Formula** | Berdasarkan kuadran SKP × Perilaku Kerja |
| **Predikat** | Sangat Baik / Baik / Cukup / Kurang / Sangat Kurang |
| **Approval** | PPK menyetujui predikat akhir |

#### F14: Approval Workflow Penilaian

```
Pegawai submit capaian
       │
       ▼
Atasan Langsung review & nilai
       │
       ├── Setuju → Kirim ke PPK
       │              │
       │              ▼
       │         PPK review & approve
       │              │
       │              ├── Setuju → Final & Lock
       │              └── Revisi → Kembali ke Atasan
       │
       └── Revisi → Kembali ke Pegawai
```

### 6.4 Modul Pelaporan & Analitik

#### F15: Laporan SKP

| Jenis Laporan | Deskripsi | Format |
|---------------|-----------|--------|
| Laporan SKP Individual | SKP per pegawai sesuai format BKN | PDF |
| Rekapitulasi Unit | Ringkasan kinerja per unit kerja | PDF, Excel |
| Ranking Kinerja | Peringkat kinerja pegawai | Excel |
| Distribusi Predikat | Distribusi predikat kinerja | PDF, Chart |
| Progress Monitoring | Status pencapaian IKI per periode | Dashboard |
| Audit Trail | Riwayat seluruh perubahan | PDF, CSV |

#### F16: Analitik Kinerja

| Dimensi Analisis | Deskripsi |
|-------------------|-----------|
| **By Pegawai** | Tren kinerja individu sepanjang waktu |
| **By Unit Kerja** | Perbandingan kinerja antar unit |
| **By IKI** | Tingkat pencapaian per indikator |
| **By Periode** | Perbandingan antar periode penilaian |
| **By Predikat** | Distribusi predikat kinerja |
| **Custom** | Analisis dengan filter dan grouping kustom |

### 6.5 Modul Administrasi

#### F17: Manajemen Pengguna & Organisasi

| Fitur | Deskripsi |
|-------|-----------|
| Struktur organisasi | Definisi unit kerja, jabatan, hierarki |
| Manajemen pegawai | CRUD data pegawai (NIP, nama, jabatan, golongan) |
| Role assignment | Assign role ke pegawai |
| Atasan-bawahan | Definisi hubungan atasan-bawahan |
| Import/Export | Bulk import pegawai via CSV/Excel |

#### F18: Konfigurasi Sistem

| Fitur | Deskripsi |
|-------|-----------|
| Periode kinerja | Setup periode dan deadline |
| Template IKI | Library template IKI yang bisa digunakan ulang |
| Skala penilaian | Konfigurasi skala dan bobot penilaian |
| Notifikasi | Setup jadwal dan template notifikasi |
| Branding | Logo, warna, nama instansi |

### 6.6 Modul Link & Resource Management

#### F19: Bookmark & Link Management

| Atribut | Deskripsi |
|---------|-----------|
| **Deskripsi** | Menyimpan dan mengelola tautan penting untuk referensi pekerjaan |
| **Aktor** | Semua role |
| **Input** | URL, nama/title, deskripsi, tags, kategori, visibilitas (private/public/unit) |
| **Output** | Link tersimpan dengan metadata, screenshot, dan searchable |
| **Fitur Utama** | - Bookmark URL dengan auto-extract metadata<br>- Screenshot otomatis halaman web<br>- Organisasi dengan collections dan tags<br>- Full-text search<br>- Share collections dengan unit/tim<br>- Link dapat dipasang ke IKI atau Item Pekerjaan<br>- Export bookmark ke HTML/JSON |
| **Use Case** | - Pegawai bookmark peraturan, SOP, template<br>- Atasan share koleksi link panduan<br>- Admin kelola link resmi (portal, dashboard)<br>- Quick access via Command Palette (Ctrl+K) |
| **Aturan Bisnis** | - Private links hanya visible oleh owner<br>- Public links visible oleh semua di organisasi<br>- Unit links visible oleh anggota unit<br>- Screenshot disimpan otomatis untuk audit trail<br>- Link dapat dikategorikan: "Peraturan", "SOP", "Template", "Dashboard", "Portal", dll |

---

## 7. Fitur Terinspirasi dari Plane

Berdasarkan analisis mendalam terhadap codebase Plane, fitur-fitur berikut diadaptasi:

### 7.1 Multiple View Layout (dari Plane Issue Views)

| View | Use Case SKP | Inspirasi Plane |
|------|-------------|-----------------|
| **List View** | Daftar item pekerjaan dengan kolom sortable | `issue-layouts/list/` - Virtualized list dengan sortable columns |
| **Kanban Board** | Tracking status item pekerjaan secara visual | `issue-layouts/kanban/` - Drag-and-drop cards dengan Atlaskit Pragmatic DnD |
| **Spreadsheet View** | Input data capaian massal seperti Excel | `issue-layouts/spreadsheet/` - Inline cell editing, sticky headers |
| **Calendar View** | Timeline deadline dan jadwal review | `issue-layouts/calendar/` - DayTile, IssueBlocks, MonthsDropdown |
| **Gantt Chart** | Timeline proyek dan milestone | `gantt-chart/` - Block resize, drag, dependencies, multiple zoom levels |

**Implementasi dari Plane yang diadaptasi:**
- Virtual scrolling untuk daftar besar (ratusan item)
- Drag-and-drop antar kolom status (Kanban)
- Inline editing di spreadsheet (klik sel langsung edit)
- Gantt chart dengan resize bar untuk ubah timeline
- Filter & grouping multi-dimensi di semua view

### 7.2 Comprehensive Audit Trail (dari Plane IssueActivity)

Diadaptasi dari model `IssueActivity` Plane yang melacak 20+ field changes:

| Fitur Audit | Deskripsi | Sumber Plane |
|-------------|-----------|--------------|
| Field-level tracking | Setiap perubahan field dicatat (old_value → new_value) | `IssueActivity.field`, `old_value`, `new_value` |
| User attribution | Setiap perubahan tercatat siapa yang mengubah | `IssueActivity.actor` |
| Timestamp precision | Epoch-based timestamp untuk concurrent edits | `IssueActivity.epoch` |
| Comment linkage | Komentar terhubung ke activity tertentu | `IssueActivity.issue_comment` |
| Background processing | Activity logging via Celery task (non-blocking) | `bgtasks/issue_activities_task.py` |

### 7.3 Notification System (dari Plane Notifications)

Diadaptasi dari model `Notification` dan `UserNotificationPreference`:

| Fitur Notifikasi | Deskripsi | Sumber Plane |
|-------------------|-----------|--------------|
| In-app notification | Notifikasi real-time dalam aplikasi | `Notification` model dengan read_at, snoozed_till |
| Email notification | Batch email setiap interval tertentu | `EmailNotificationLog` + Celery beat |
| User preferences | Kontrol notifikasi per jenis event | `UserNotificationPreference` per workspace/project |
| Snooze & archive | Tunda atau arsipkan notifikasi | `snoozed_till`, `archived_at` fields |
| Mention system | @mention untuk notifikasi langsung | `sender` field ("mentioned", "assigned") |

**Notification Events untuk SKP:**
- Deadline mendekati (H-7, H-3, H-1)
- Capaian disubmit (notify atasan)
- Penilaian selesai (notify pegawai)
- Approval/rejection (notify submitter)
- Perubahan target (notify affected pegawai)
- Periode baru dibuka

### 7.4 Analytics & Reporting (dari Plane Analytics)

Diadaptasi dari `AnalyticView` model dan endpoint analitik:

| Fitur Analitik | Deskripsi | Sumber Plane |
|----------------|-----------|--------------|
| Multi-axis analysis | X-axis, Y-axis, dan segmentasi | `AnalyticsEndpoint` dengan x_axis, y_axis, segment |
| Dynamic filtering | Filter JSON-based yang fleksibel | `AnalyticView.query` (JSONField) |
| CSV export | Export data analitik ke CSV | `export-to-csv` library |
| Chart visualization | Grafik interaktif | Recharts library |
| Saved views | Simpan dan reuse konfigurasi analitik | `AnalyticView` model (name, query_dict) |

### 7.5 Export System (dari Plane Exporter)

| Fitur Export | Deskripsi | Sumber Plane |
|-------------|-----------|--------------|
| Multi-format | CSV, Excel, JSON, PDF | `ExporterHistory.provider` choices |
| Background processing | Export besar diproses di background | Celery task `issue_export_task` |
| Progress tracking | Status: queued → processing → completed → failed | `ExporterHistory.status` |
| Filtered export | Export berdasarkan filter aktif | `ExporterHistory.filters` (JSONField) |
| Presigned URL | Download link sementara yang aman | S3/MinIO presigned URL generation |
| Multi-project export | Export dari beberapa unit sekaligus | `ExporterHistory.project` (ArrayField) |

### 7.6 File Attachment System (dari Plane FileAsset)

| Fitur | Deskripsi | Sumber Plane |
|-------|-----------|--------------|
| Entity-based attachment | File terhubung ke entitas spesifik | `FileAsset.entity_type` enum |
| Metadata storage | Simpan info file dalam JSON | `FileAsset.attributes` (JSONField) |
| Size tracking | Track ukuran file | `FileAsset.size` |
| Upload status | Track apakah upload sudah selesai | `FileAsset.is_uploaded` |
| S3-compatible storage | Cloud storage yang scalable | MinIO/S3 integration |
| Soft delete | File tidak langsung dihapus permanen | `FileAsset.is_deleted`, `is_archived` |

### 7.7 Dashboard Widget System (dari Plane Home Dashboard)

| Fitur Dashboard | Deskripsi | Sumber Plane |
|-----------------|-----------|--------------|
| Configurable widgets | Enable/disable widget per user | `WorkspaceHomePreference` model |
| Widget ordering | Atur urutan widget | `sort_order` field |
| Widget types | Quick links, recents, stickies | `HOME_WIDGETS_LIST` configuration |
| Empty states | Pesan informatif saat data kosong | Empty state components |

**Widget SKP yang direncanakan:**
- Overview Capaian Kinerja (progress bar per IKI)
- Item Pekerjaan Mendekati Deadline
- Pending Approvals (untuk atasan)
- Statistik Unit Kerja
- Quick Actions (shortcut ke task umum)
- Aktivitas Terbaru

### 7.8 Command Palette / Quick Search (dari Plane Power-K)

| Fitur | Deskripsi | Sumber Plane |
|-------|-----------|--------------|
| Global search | Pencarian pegawai, IKI, item pekerjaan | Power-K SearchMenu |
| Quick navigation | Navigasi cepat via keyboard | CommandsList + shortcuts |
| Context-aware | Menu berubah sesuai halaman aktif | ContextIndicator + page-based menus |
| Keyboard shortcuts | Shortcut untuk aksi umum | CommandItemShortcutBadge |

**Shortcut SKP yang direncanakan:**
- `Ctrl+K` — Buka command palette
- `Ctrl+N` — Buat item pekerjaan baru
- `Ctrl+Shift+C` — Input capaian cepat
- `Ctrl+D` — Buka dashboard
- `Ctrl+/` — Bantuan shortcut

### 7.9 State Management & Workflow (dari Plane State System)

| Fitur | Deskripsi | Sumber Plane |
|-------|-----------|--------------|
| State groups | Pengelompokan status dalam kategori | `State.group` (backlog, started, completed, etc) |
| Custom colors | Warna per status | `State.color` |
| Default state | Status default untuk item baru | `State.default` |
| Configurable per project | Workflow bisa berbeda per unit | State per Project |
| Auto completion date | Otomatis set tanggal selesai | `Issue.completed_at` auto-set |
| Sequence ordering | Urutan status bisa dikustom | `State.sequence` |

### 7.10 Soft Delete & Data Safety (dari Plane BaseModel Pattern)

| Pattern | Deskripsi | Sumber Plane |
|---------|-----------|--------------|
| Soft delete | `deleted_at` timestamp, bukan hard delete | `BaseModel.deleted_at` |
| Audit fields | Auto `created_by`, `updated_by`, `created_at`, `updated_at` | `AuditModel` mixin |
| UUID primary keys | Hindari sequential ID exposure | `BaseModel.id = UUIDField` |
| Conditional unique constraints | `UNIQUE WHERE deleted_at IS NULL` | Django constraint pattern |

### 7.11 Link & Resource Management (Terinspirasi Linkwarden)

Fitur bookmark dan pengelolaan tautan penting untuk referensi pekerjaan, seperti:

| Fitur | Deskripsi | Use Case SKP |
|-------|-----------|--------------|
| **Link Collections** | Kumpulkan tautan penting dalam koleksi | Referensi peraturan, SOP, template dokumen |
| **Screenshot Archival** | Otomatis screenshot halaman yang di-bookmark | Arsip halaman web untuk audit trail |
| **Tag & Categorize** | Organisir link dengan tag dan kategori | Kategorisasi: "Peraturan", "Template", "Panduan", "Dashboard" |
| **Full-text Search** | Cari dalam konten link yang disimpan | Cari keyword dalam peraturan atau panduan |
| **Shared Collections** | Bagikan koleksi link dengan tim/unit | PPK share link ke anggota unit |
| **Public/Private Links** | Kontrol visibilitas link | Private: link pribadi, Public: link organisasi |
| **Metadata Extraction** | Auto-extract title, description, favicon | Info lengkap saat bookmark |
| **Ekspor Bookmark** | Export ke HTML/JSON | Backup atau migrasi data |

**Use Case dalam SKP ASN:**
- **Pegawai**: Bookmark peraturan, SOP, template formulir SKP
- **Atasan**: Share koleksi link panduan ke tim
- **Admin**: Kelola link resmi (e-Kinerja, SIASN, portal HR)
- **PPK**: Bookmark dashboard analytics, link rapat online
- **Semua**: Quick access ke link yang sering digunakan via Command Palette (Ctrl+K)

**Integrasi dengan SKP:**
- Link dapat dipasang ke IKI atau Item Pekerjaan tertentu (sebagai referensi)
- Widget dashboard menampilkan "Recently Bookmarked Links"
- Notifikasi jika ada link baru di-share oleh atasan/admin
- Link dapat disertakan dalam komentar dan deskripsi

---

## 8. Data Model

### 8.1 Entity Relationship Diagram

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ Organization │────<│   Unit Kerja     │────<│    Pegawai       │
│              │     │                  │     │ (NIP, Jabatan,   │
│ nama, logo   │     │ nama, kode,      │     │  Golongan)       │
│ alamat       │     │ kepala (FK User) │     │ atasan (FK User) │
└──────────────┘     └──────────────────┘     └──────┬───────────┘
                                                      │
                     ┌──────────────────┐             │
                     │  Periode Kinerja │             │
                     │                  │             │
                     │ nama, tahun,     │             │
                     │ tgl_mulai,       │             │
                     │ tgl_selesai,     │             │
                     │ status, jenis    │             │
                     └────────┬─────────┘             │
                              │                       │
                    ┌─────────┴─────────┐             │
                    │                   │             │
              ┌─────┴──────┐    ┌───────┴──────────┐  │
              │ RK Pimpinan│    │ Penilaian Kinerja│  │
              │            │    │                  │  │
              │ pimpinan   │    │ pegawai          │<─┤
              │ (FK User)  │    │ penilai (FK User)│  │
              │ status     │    │ nilai_skp        │  │
              │ approved_at│    │ nilai_perilaku   │  │
              └─────┬──────┘    │ predikat         │  │
                    │           │ status_approval  │  │
              ┌─────┴──────┐    └──────────────────┘  │
              │ IKI Pimpinan│                          │
              │            │                          │
              │ kode, nama │                          │
              │ deskripsi  │                          │
              └─────┬──────┘                          │
                    │                                 │
              ┌─────┴──────┐                          │
              │  Target    │                          │
              │  Aspek     │                          │
              │            │                          │
              │ aspek      │                          │
              │ target_val │                          │
              │ satuan     │                          │
              └─────┬──────┘                          │
                    │                                 │
              ┌─────┴──────┐                          │
              │   Proyek   │                          │
              │            │                          │
              │ nama       │                          │
              │ pic (FK)   │                          │
              │ tgl_mulai  │                          │
              │ tgl_target │                          │
              │ status     │                          │
              └─────┬──────┘                          │
                    │                                 │
              ┌─────┴──────┐                          │
              │ RK Anggota │                          │
              │            │<─────────────────────────┘
              │ pegawai    │
              │ (FK User)  │
              │ atasan     │
              │ penilai    │
              │ status     │
              └─────┬──────┘
                    │
              ┌─────┴──────┐
              │IKI Anggota │
              │            │
              │ kode, nama │
              │ linked_iki │
              │ (FK IKI    │
              │  Pimpinan) │
              └─────┬──────┘
                    │
        ┌───────────┼───────────┐
        │           │           │
  ┌─────┴──────┐ ┌──┴──────┐ ┌──┴──────────┐
  │Target Aspek│ │ Capaian │ │    Item     │
  │            │ │   IKI   │ │  Pekerjaan  │
  │ aspek      │ │         │ │             │
  │ target_val │ │ periode │ │ nama        │
  │ satuan     │ │ realisasi│ │ pelaksana   │
  └────────────┘ │ persen  │ │ status      │
                 │ bukti   │ │ prioritas   │
                 └─────────┘ │ deadline    │
                             └──────┬──────┘
                                    │
                          ┌─────────┼─────────┐
                          │         │         │
                    ┌─────┴───┐ ┌───┴────┐ ┌──┴──────┐
                    │Capaian  │ │Activity│ │ Bukti   │
                    │ Item    │ │  Log   │ │ Dukung  │
                    │         │ │        │ │         │
                    │realisasi│ │ field  │ │ file    │
                    │keterangan│ │old_val│ │ nama    │
                    │tgl      │ │new_val │ │ size    │
                    └─────────┘ │ actor  │ │ type    │
                                └────────┘ └─────────┘
```

### 8.2 Detail Model (Database Schema)

#### Core Models

```python
# BaseModel - Semua model inherit dari ini
class BaseModel:
    id            = UUIDField(primary_key=True)
    created_at    = DateTimeField(auto_now_add=True)
    updated_at    = DateTimeField(auto_now=True)
    created_by    = ForeignKey(User, nullable=True)
    updated_by    = ForeignKey(User, nullable=True)
    deleted_at    = DateTimeField(nullable=True)  # Soft delete
```

#### Organisasi & Pegawai

```python
class Organization(BaseModel):
    name          = CharField(255)
    slug          = SlugField(unique=True)
    logo          = FileField(nullable=True)
    address       = TextField(blank=True)
    phone         = CharField(20, blank=True)
    email         = EmailField(blank=True)
    timezone      = CharField(50, default="Asia/Jakarta")

class UnitKerja(BaseModel):
    organization  = ForeignKey(Organization)
    parent        = ForeignKey("self", nullable=True)  # Hierarki
    name          = CharField(255)
    code          = CharField(50)
    kepala        = ForeignKey(User, nullable=True)
    level         = IntegerField()  # 1=Eselon I, 2=Eselon II, dst
    sort_order    = FloatField(default=65535)

class Pegawai(BaseModel):
    user          = OneToOneField(User)
    organization  = ForeignKey(Organization)
    unit_kerja    = ForeignKey(UnitKerja)
    nip           = CharField(18, unique=True)
    nama_lengkap  = CharField(255)
    jabatan       = CharField(255)
    jenis_jabatan = CharField(choices)  # JPT, Administrator, Pengawas, Pelaksana, Fungsional
    golongan      = CharField(10)       # III/a, III/b, IV/a, dst
    eselon        = CharField(10, blank=True)
    atasan_langsung = ForeignKey("self", nullable=True)
    tanggal_masuk = DateField()
    status        = CharField(choices)  # Aktif, Cuti, Pensiun, Pindah
    foto          = FileField(nullable=True)

class OrganizationMember(BaseModel):
    organization  = ForeignKey(Organization)
    user          = ForeignKey(User)
    role          = IntegerField(choices=ROLE_CHOICES)
    # ROLE_CHOICES:
    # 30 = PPK (Pejabat Penilai Kinerja)
    # 25 = Admin HR
    # 20 = Atasan/Penilai
    # 15 = Pegawai
    # 10 = Auditor/Viewer
    is_active     = BooleanField(default=True)
```

#### Periode & Rencana Kinerja

```python
class PeriodeKinerja(BaseModel):
    organization  = ForeignKey(Organization)
    name          = CharField(255)           # "Tahun 2026"
    year          = IntegerField()
    jenis         = CharField(default='TAHUNAN')  # TAHUNAN (default)
    start_date    = DateField()
    end_date      = DateField()
    status        = CharField(choices)       # DRAFT, AKTIF, PENILAIAN, SELESAI, LOCKED
    is_active     = BooleanField(default=False)
    # Evaluasi: Bulanan dan Tahunan

class RencanaKinerjaPimpinan(BaseModel):
    organization  = ForeignKey(Organization)
    periode       = ForeignKey(PeriodeKinerja)
    pimpinan      = ForeignKey(User)         # Ketua/Kepala Dinas
    unit_kerja    = ForeignKey(UnitKerja, nullable=True)
    visi          = TextField(blank=True)
    misi          = TextField(blank=True)
    description   = TextField(blank=True)
    status        = CharField(choices)       # DRAFT, DIAJUKAN, DISETUJUI, REVISI
    approved_by   = ForeignKey(User, nullable=True)
    approved_at   = DateTimeField(nullable=True)
    sort_order    = FloatField(default=65535)

class IKIPimpinan(BaseModel):
    rencana_kinerja = ForeignKey(RencanaKinerjaPimpinan)
    code          = CharField(50)            # "IKI-01", "IKI-02"
    name          = CharField(500)
    description   = TextField(blank=True)
    perspektif    = CharField(choices)       # PENERIMA_LAYANAN, PROSES_BISNIS, PENGUATAN_INTERNAL, ANGGARAN
    bobot         = DecimalField(5,2)        # Persentase bobot (total 100%)
    sort_order    = FloatField(default=65535)

class TargetAspek(BaseModel):
    """Target per aspek untuk IKI (bisa digunakan untuk IKI Pimpinan maupun Anggota)"""
    content_type  = ForeignKey(ContentType)  # Generic relation
    object_id     = UUIDField()
    iki           = GenericForeignKey()       # Bisa ke IKIPimpinan atau IKIAnggota
    aspek         = CharField(choices)       # KUANTITAS, KUALITAS, WAKTU, BIAYA
    target_value  = DecimalField(12,2)
    satuan        = CharField(100)           # %, dokumen, hari, rupiah, kegiatan
    description   = CharField(500, blank=True)

class Proyek(BaseModel):
    organization  = ForeignKey(Organization)
    periode       = ForeignKey(PeriodeKinerja)
    rencana_kinerja = ForeignKey(RencanaKinerjaPimpinan)
    name          = CharField(255)
    description   = TextField(blank=True)
    pic           = ForeignKey(User)
    start_date    = DateField(nullable=True)
    target_date   = DateField(nullable=True)
    status        = CharField(choices)       # PLANNED, IN_PROGRESS, COMPLETED, CANCELLED, ON_HOLD
    color         = CharField(7, default="#3b82f6")
    sort_order    = FloatField(default=65535)

class ProyekIKI(BaseModel):
    """Link many-to-many antara Proyek dan IKI Pimpinan"""
    proyek        = ForeignKey(Proyek)
    iki_pimpinan  = ForeignKey(IKIPimpinan)
```

#### RK Anggota & Item Pekerjaan

```python
class RencanaKinerjaAnggota(BaseModel):
    organization  = ForeignKey(Organization)
    periode       = ForeignKey(PeriodeKinerja)
    proyek        = ForeignKey(Proyek, nullable=True)
    pegawai       = ForeignKey(User)          # Pegawai ybs
    atasan_penilai = ForeignKey(User)         # Atasan langsung / penilai
    unit_kerja    = ForeignKey(UnitKerja)
    status        = CharField(choices)        # DRAFT, DIAJUKAN, DISETUJUI, REVISI, FINAL
    submitted_at  = DateTimeField(nullable=True)
    approved_by   = ForeignKey(User, nullable=True)
    approved_at   = DateTimeField(nullable=True)
    revision_note = TextField(blank=True)
    sort_order    = FloatField(default=65535)

class IKIAnggota(BaseModel):
    rencana_kinerja = ForeignKey(RencanaKinerjaAnggota)
    linked_iki_pimpinan = ForeignKey(IKIPimpinan, nullable=True)  # Cascading link
    linked_proyek = ForeignKey(Proyek, nullable=True)
    code          = CharField(50)
    name          = CharField(500)
    description   = TextField(blank=True)
    bobot         = DecimalField(5,2)
    sort_order    = FloatField(default=65535)

class ItemPekerjaan(BaseModel):
    organization  = ForeignKey(Organization)
    rencana_kinerja = ForeignKey(RencanaKinerjaAnggota)
    iki_anggota   = ForeignKey(IKIAnggota)
    parent        = ForeignKey("self", nullable=True)  # Sub-items
    name          = CharField(500)
    description   = TextField(blank=True)
    description_html = TextField(blank=True)  # Rich text
    prioritas     = CharField(choices)        # URGENT, HIGH, MEDIUM, LOW
    status        = ForeignKey(StatusWorkflow)
    start_date    = DateField(nullable=True)
    target_date   = DateField(nullable=True)
    completed_at  = DateTimeField(nullable=True)
    sort_order    = FloatField(default=65535)
    sequence_id   = IntegerField()            # Auto-increment per RK (ITM-001)

class ItemPekerjaanPelaksana(BaseModel):
    """Many-to-many: Item Pekerjaan ↔ Pelaksana"""
    item          = ForeignKey(ItemPekerjaan)
    pelaksana     = ForeignKey(User)

class StatusWorkflow(BaseModel):
    """Status kustom per organisasi"""
    organization  = ForeignKey(Organization)
    name          = CharField(255)           # "Belum Mulai", "Dalam Proses", "Selesai"
    group         = CharField(choices)       # BACKLOG, UNSTARTED, STARTED, COMPLETED, CANCELLED
    color         = CharField(7)
    sequence      = FloatField()
    is_default    = BooleanField(default=False)
```

#### Capaian & Bukti Dukung

```python
class CapaianIKI(BaseModel):
    """Capaian per IKI Anggota per periode pelaporan"""
    iki_anggota   = ForeignKey(IKIAnggota)
    periode_lapor = CharField(choices)        # JANUARI, FEBRUARI, ..., TRIWULAN_I, SEMESTER_I
    aspek         = CharField(choices)        # KUANTITAS, KUALITAS, WAKTU, BIAYA
    target_value  = DecimalField(12,2)        # Snapshot target saat pelaporan
    realisasi     = DecimalField(12,2)
    persentase    = DecimalField(5,2)         # Auto-calculated
    keterangan    = TextField(blank=True)
    reported_by   = ForeignKey(User)
    reported_at   = DateTimeField()
    verified_by   = ForeignKey(User, nullable=True)
    verified_at   = DateTimeField(nullable=True)
    status        = CharField(choices)        # DRAFT, SUBMITTED, VERIFIED, REJECTED

class CapaianItem(BaseModel):
    """Capaian per item pekerjaan"""
    item_pekerjaan = ForeignKey(ItemPekerjaan)
    tanggal       = DateField()
    realisasi     = DecimalField(12,2)
    satuan        = CharField(100)
    keterangan    = TextField(blank=True)
    reported_by   = ForeignKey(User)

class BuktiDukung(BaseModel):
    """File bukti dukung (generic, bisa untuk capaian IKI atau item)"""
    content_type  = ForeignKey(ContentType)
    object_id     = UUIDField()
    parent        = GenericForeignKey()       # Bisa ke CapaianIKI atau CapaianItem
    file          = FileField()
    file_name     = CharField(255)
    file_size     = FloatField()              # Bytes
    file_type     = CharField(50)             # MIME type
    description   = CharField(500, blank=True)
    is_uploaded   = BooleanField(default=False)
    storage_metadata = JSONField(default=dict)
```

#### Penilaian Kinerja

```python
class PenilaianKinerja(BaseModel):
    organization  = ForeignKey(Organization)
    periode       = ForeignKey(PeriodeKinerja)
    pegawai       = ForeignKey(User)
    penilai       = ForeignKey(User)          # Atasan langsung
    rencana_kinerja = ForeignKey(RencanaKinerjaAnggota)

    # Nilai SKP (auto-calculated dari capaian IKI)
    nilai_skp     = DecimalField(5,2, nullable=True)

    # Nilai Perilaku Kerja
    orientasi_pelayanan = CharField(choices)  # DI_BAWAH, SESUAI, DI_ATAS
    komitmen      = CharField(choices)
    inisiatif_kerja = CharField(choices)
    kerja_sama    = CharField(choices)
    kepemimpinan  = CharField(choices, nullable=True)  # Hanya untuk struktural
    nilai_perilaku = DecimalField(5,2, nullable=True)

    # Predikat Akhir
    predikat      = CharField(choices)        # SANGAT_BAIK, BAIK, CUKUP, KURANG, SANGAT_KURANG
    catatan_penilai = TextField(blank=True)
    rekomendasi   = TextField(blank=True)

    # Approval workflow
    status        = CharField(choices)        # DRAFT, SUBMITTED, REVIEWED, APPROVED, REJECTED
    submitted_at  = DateTimeField(nullable=True)
    reviewed_at   = DateTimeField(nullable=True)
    approved_by   = ForeignKey(User, nullable=True)  # PPK
    approved_at   = DateTimeField(nullable=True)
    rejection_note = TextField(blank=True)

class NilaiIKI(BaseModel):
    """Nilai per IKI dalam penilaian"""
    penilaian     = ForeignKey(PenilaianKinerja)
    iki_anggota   = ForeignKey(IKIAnggota)
    nilai_kuantitas = DecimalField(5,2, nullable=True)
    nilai_kualitas = DecimalField(5,2, nullable=True)
    nilai_waktu   = DecimalField(5,2, nullable=True)
    nilai_biaya   = DecimalField(5,2, nullable=True)
    nilai_akhir   = DecimalField(5,2)         # Rata-rata aspek
    catatan       = TextField(blank=True)
```

#### Sistem Pendukung

```python
class ActivityLog(BaseModel):
    """Audit trail setiap perubahan (terinspirasi Plane IssueActivity)"""
    organization  = ForeignKey(Organization)
    entity_type   = CharField(100)           # "rk_pimpinan", "iki_anggota", "item_pekerjaan", etc
    entity_id     = UUIDField()
    actor         = ForeignKey(User)
    verb          = CharField(50)            # created, updated, deleted, approved, rejected
    field         = CharField(255, blank=True)
    old_value     = TextField(blank=True)
    new_value     = TextField(blank=True)
    comment       = TextField(blank=True)
    metadata      = JSONField(default=dict)
    epoch         = FloatField()

class Notification(BaseModel):
    """Notifikasi (terinspirasi Plane Notification model)"""
    organization  = ForeignKey(Organization)
    entity_type   = CharField(100)
    entity_id     = UUIDField()
    title         = CharField(500)
    message       = TextField()
    message_html  = TextField(blank=True)
    sender_type   = CharField(50)            # system, mention, assignment, deadline, approval
    triggered_by  = ForeignKey(User, nullable=True)
    receiver      = ForeignKey(User)
    read_at       = DateTimeField(nullable=True)
    snoozed_till  = DateTimeField(nullable=True)
    archived_at   = DateTimeField(nullable=True)

class NotificationPreference(BaseModel):
    """Preferensi notifikasi per user (terinspirasi Plane)"""
    user          = ForeignKey(User)
    organization  = ForeignKey(Organization)
    deadline_reminder = BooleanField(default=True)
    capaian_submitted = BooleanField(default=True)
    approval_update = BooleanField(default=True)
    status_change = BooleanField(default=True)
    mention       = BooleanField(default=True)
    email_enabled = BooleanField(default=True)

class Comment(BaseModel):
    """Komentar pada entitas (terinspirasi Plane IssueComment)"""
    content_type  = ForeignKey(ContentType)
    object_id     = UUIDField()
    parent_entity = GenericForeignKey()
    parent        = ForeignKey("self", nullable=True)  # Threaded
    actor         = ForeignKey(User)
    body          = TextField()
    body_html     = TextField(blank=True)
    edited_at     = DateTimeField(nullable=True)

class ExportHistory(BaseModel):
    """Riwayat export (terinspirasi Plane ExporterHistory)"""
    organization  = ForeignKey(Organization)
    initiated_by  = ForeignKey(User)
    export_type   = CharField(choices)       # SKP_INDIVIDUAL, REKAP_UNIT, RANKING, AUDIT_TRAIL
    format        = CharField(choices)       # PDF, CSV, XLSX
    status        = CharField(choices)       # QUEUED, PROCESSING, COMPLETED, FAILED
    file_url      = URLField(blank=True)
    filters       = JSONField(default=dict)
    error_message = TextField(blank=True)

class TemplateIKI(BaseModel):
    """Library template IKI yang reusable"""
    organization  = ForeignKey(Organization)
    name          = CharField(500)
    description   = TextField(blank=True)
    perspektif    = CharField(choices)
    default_aspek = JSONField(default=list)  # [{aspek, satuan, target_example}]
    is_global     = BooleanField(default=False)  # Template dari pusat
    usage_count   = IntegerField(default=0)

class BookmarkCollection(BaseModel):
    """Koleksi bookmark untuk organisasi"""
    organization  = ForeignKey(Organization)
    owner         = ForeignKey(User)
    name          = CharField(255)
    description   = TextField(blank=True)
    icon          = CharField(50, blank=True)  # Icon identifier
    visibility    = CharField(choices)         # PRIVATE, UNIT, PUBLIC
    unit_kerja    = ForeignKey(UnitKerja, null=True)  # If visibility = UNIT
    is_shared     = BooleanField(default=False)
    sort_order    = IntegerField(default=0)

class Bookmark(BaseModel):
    """Bookmark URL dan resource penting"""
    organization  = ForeignKey(Organization)
    collection    = ForeignKey(BookmarkCollection, null=True)
    owner         = ForeignKey(User)

    # URL & Metadata
    url           = URLField(max_length=2048)
    title         = CharField(500)
    description   = TextField(blank=True)
    favicon_url   = URLField(max_length=2048, blank=True)
    screenshot_url = URLField(max_length=2048, blank=True)

    # Organization
    tags          = ArrayField(CharField(100), default=list)
    category      = CharField(100, blank=True)  # "Peraturan", "SOP", "Template", etc

    # Relations (optional)
    iki           = ForeignKey(IKIAnggota, null=True)  # Link to IKI
    item_pekerjaan = ForeignKey(ItemPekerjaan, null=True)  # Link to task

    # Visibility
    visibility    = CharField(choices)         # PRIVATE, UNIT, PUBLIC
    unit_kerja    = ForeignKey(UnitKerja, null=True)

    # Metadata
    content_text  = TextField(blank=True)      # For full-text search
    metadata      = JSONField(default=dict)    # Extra extracted metadata

    # Stats
    click_count   = IntegerField(default=0)
    last_accessed = DateTimeField(null=True)
```

---

## 9. Alur Kerja (Workflows)

### 9.1 Siklus SKP Tahunan

```
                    PERENCANAAN (Jan-Feb)
                    ┌────────────────────┐
                    │ 1. Admin buka      │
                    │    periode baru    │
                    │ 2. Pimpinan susun  │
                    │    RK & IKI        │
                    │ 3. Cascading ke    │
                    │    proyek & anggota│
                    │ 4. Pegawai susun   │
                    │    RK individu     │
                    │ 5. Approval atasan │
                    └────────┬───────────┘
                             │
                             ▼
                    PELAKSANAAN (Mar-Jun)
                    ┌────────────────────┐
                    │ 6. Pegawai kerja   │
                    │    & lapor capaian │
                    │ 7. Upload bukti    │
                    │ 8. Atasan monitor  │
                    │    via dashboard   │
                    │ 9. Coaching &      │
                    │    pembinaan       │
                    └────────┬───────────┘
                             │
                             ▼
                    EVALUASI TENGAH TAHUN (Jul)
                    ┌────────────────────┐
                    │ 10. Review capaian │
                    │     bulanan (akum.)│
                    │ 11. Penyesuaian    │
                    │     target (jika   │
                    │     perlu)         │
                    │ 12. Feedback       │
                    └────────┬───────────┘
                             │
                             ▼
                    PELAKSANAAN (Aug-Nov)
                    ┌────────────────────┐
                    │ 13. Lanjut kerja   │
                    │     & lapor        │
                    │ 14. Monitor &      │
                    │     coaching       │
                    └────────┬───────────┘
                             │
                             ▼
                    PENILAIAN (Des)
                    ┌────────────────────┐
                    │ 15. Pegawai submit │
                    │     capaian final  │
                    │ 16. Atasan nilai   │
                    │     SKP & Perilaku │
                    │ 17. PPK approve    │
                    │     predikat       │
                    │ 18. Generate       │
                    │     laporan        │
                    │ 19. Lock periode   │
                    └────────────────────┘
```

### 9.2 Workflow Rencana Kinerja

```
┌──────┐    Submit    ┌──────────┐   Approve   ┌──────────┐
│ DRAFT├─────────────>│ DIAJUKAN ├────────────>│ DISETUJUI│
└──┬───┘              └─────┬────┘             └──────────┘
   │                        │
   │   Edit                 │ Revisi (dengan catatan)
   │◄──────────────────────-┘
   │
   └──> Bisa diedit kapan saja selama masih DRAFT
```

### 9.3 Workflow Capaian

```
                 ┌──────┐
                 │ DRAFT│  Pegawai mengisi
                 └──┬───┘
                    │ Submit
                    ▼
              ┌───────────┐
              │ SUBMITTED │  Menunggu verifikasi atasan
              └─────┬─────┘
                    │
           ┌────────┴────────┐
           │                 │
           ▼                 ▼
    ┌────────────┐    ┌───────────┐
    │  VERIFIED  │    │ REJECTED  │
    │            │    │           │
    │ Atasan     │    │ Kembali   │
    │ approve    │    │ ke DRAFT  │
    └────────────┘    └───────────┘
```

### 9.4 Workflow Penilaian Kinerja

```
┌──────┐   Atasan submit   ┌──────────┐   PPK review   ┌──────────┐
│ DRAFT├───────────────────>│ SUBMITTED├───────────────>│ REVIEWED │
└──────┘                    └─────┬────┘               └─────┬────┘
                                  │                          │
                                  │ Revisi                   │
                                  │◄─────────────────────────┘
                                                             │
                                                   ┌─────────┴─────────┐
                                                   │                   │
                                                   ▼                   ▼
                                            ┌───────────┐       ┌───────────┐
                                            │ APPROVED  │       │ REJECTED  │
                                            │ (Final)   │       │           │
                                            └───────────┘       └───────────┘
```

---

## 10. API Design

### 10.1 API Architecture

Aplikasi SKP ASN menggunakan Next.js 15+ dengan dua approach untuk API:

1. **RESTful API Routes** (`/api/v1/*`): Untuk operasi CRUD dan integrasi eksternal
   - Lokasi: `app/api/v1/[endpoint]/route.ts`
   - HTTP Methods: GET, POST, PATCH, DELETE
   - Autentikasi: Middleware berbasis next-auth session

2. **Server Actions**: Untuk form submissions dan mutations dari client components
   - Lokasi: `app/actions/[domain]/[action].ts`
   - Benefit: Type-safe, no explicit API endpoint needed
   - Use case: Form handling, optimistic updates

Dokumentasi ini fokus pada RESTful API structure untuk referensi dan integrasi eksternal.

### 10.2 RESTful API Structure

```
/api/v1/
├── auth/
│   ├── POST   /login
│   ├── POST   /logout
│   ├── POST   /refresh-token
│   └── GET    /me
│
├── organizations/
│   ├── GET    /                          # List (admin)
│   ├── POST   /                          # Create
│   └── /:org_slug/
│       ├── GET    /                      # Detail
│       ├── PATCH  /                      # Update
│       ├── GET    /members/              # List members
│       ├── POST   /members/              # Add member
│       ├── PATCH  /members/:id/          # Update role
│       ├── DELETE /members/:id/          # Remove
│       │
│       ├── /unit-kerja/
│       │   ├── GET    /                  # List
│       │   ├── POST   /                  # Create
│       │   ├── PATCH  /:id/             # Update
│       │   └── DELETE /:id/             # Delete
│       │
│       ├── /pegawai/
│       │   ├── GET    /                  # List with filters
│       │   ├── POST   /                  # Create
│       │   ├── GET    /:id/             # Detail
│       │   ├── PATCH  /:id/             # Update
│       │   ├── DELETE /:id/             # Delete
│       │   └── POST   /import/          # Bulk import CSV
│       │
│       ├── /periode/
│       │   ├── GET    /                  # List
│       │   ├── POST   /                  # Create
│       │   ├── PATCH  /:id/             # Update
│       │   ├── PATCH  /:id/activate/    # Activate
│       │   └── PATCH  /:id/lock/        # Lock
│       │
│       ├── /rk-pimpinan/
│       │   ├── GET    /                  # List by periode
│       │   ├── POST   /                  # Create
│       │   ├── GET    /:id/             # Detail (include IKIs)
│       │   ├── PATCH  /:id/             # Update
│       │   ├── POST   /:id/submit/      # Submit for approval
│       │   ├── POST   /:id/approve/     # Approve
│       │   ├── POST   /:id/reject/      # Reject with note
│       │   │
│       │   └── /:rk_id/iki/
│       │       ├── GET    /              # List IKI
│       │       ├── POST   /              # Create IKI
│       │       ├── PATCH  /:id/         # Update IKI
│       │       ├── DELETE /:id/         # Delete IKI
│       │       └── /:iki_id/target/
│       │           ├── GET    /          # List targets
│       │           ├── POST   /          # Create target
│       │           └── PATCH  /:id/     # Update target
│       │
│       ├── /proyek/
│       │   ├── GET    /                  # List
│       │   ├── POST   /                  # Create
│       │   ├── GET    /:id/             # Detail
│       │   ├── PATCH  /:id/             # Update
│       │   ├── DELETE /:id/             # Delete
│       │   └── /:id/iki/               # Linked IKIs
│       │
│       ├── /rk-anggota/
│       │   ├── GET    /                  # List (filtered by pegawai, unit, periode)
│       │   ├── POST   /                  # Create
│       │   ├── GET    /:id/             # Detail
│       │   ├── PATCH  /:id/             # Update
│       │   ├── POST   /:id/submit/
│       │   ├── POST   /:id/approve/
│       │   ├── POST   /:id/reject/
│       │   │
│       │   └── /:rk_id/
│       │       ├── /iki/
│       │       │   ├── GET    /
│       │       │   ├── POST   /
│       │       │   ├── PATCH  /:id/
│       │       │   └── /:iki_id/
│       │       │       ├── /target/     # Target aspek
│       │       │       └── /capaian/    # Capaian per IKI
│       │       │           ├── GET    /
│       │       │           ├── POST   /
│       │       │           ├── PATCH  /:id/
│       │       │           ├── POST   /:id/submit/
│       │       │           └── POST   /:id/verify/
│       │       │
│       │       └── /item-pekerjaan/
│       │           ├── GET    /          # List with filters
│       │           ├── POST   /          # Create
│       │           ├── GET    /:id/     # Detail
│       │           ├── PATCH  /:id/     # Update
│       │           ├── DELETE /:id/     # Delete
│       │           ├── POST   /:id/capaian/     # Report achievement
│       │           ├── POST   /:id/bukti/       # Upload evidence
│       │           └── GET    /:id/activity/    # Activity log
│       │
│       ├── /penilaian/
│       │   ├── GET    /                  # List
│       │   ├── POST   /                  # Create/initiate
│       │   ├── GET    /:id/             # Detail
│       │   ├── PATCH  /:id/             # Update scores
│       │   ├── POST   /:id/submit/      # Submit
│       │   ├── POST   /:id/approve/     # PPK approve
│       │   └── POST   /:id/reject/      # PPK reject
│       │
│       ├── /analytics/
│       │   ├── GET    /                  # General analytics
│       │   ├── POST   /custom/          # Custom query
│       │   └── GET    /export/          # Export analytics
│       │
│       ├── /notifications/
│       │   ├── GET    /                  # List (unread, all)
│       │   ├── PATCH  /:id/read/        # Mark as read
│       │   ├── PATCH  /:id/snooze/      # Snooze
│       │   ├── PATCH  /:id/archive/     # Archive
│       │   ├── POST   /mark-all-read/   # Mark all as read
│       │   └── GET    /preferences/     # Notification preferences
│       │
│       ├── /export/
│       │   ├── POST   /                  # Initiate export
│       │   ├── GET    /                  # List export history
│       │   └── GET    /:id/download/    # Download
│       │
│       ├── /activity-log/
│       │   └── GET    /                  # Audit trail with filters
│       │
│       ├── /templates/
│       │   ├── GET    /iki/             # IKI templates
│       │   ├── POST   /iki/             # Create template
│       │   └── PATCH  /iki/:id/         # Update template
│       │
│       ├── /bookmarks/
│       │   ├── GET    /                  # List bookmarks
│       │   ├── POST   /                  # Create bookmark
│       │   ├── GET    /:id/             # Detail
│       │   ├── PATCH  /:id/             # Update
│       │   ├── DELETE /:id/             # Delete
│       │   ├── GET    /collections/     # List collections
│       │   ├── POST   /collections/     # Create collection
│       │   ├── GET    /collections/:id/ # Collection detail
│       │   ├── POST   /:id/screenshot/  # Capture screenshot
│       │   ├── GET    /search/          # Full-text search
│       │   ├── POST   /export/          # Export bookmarks
│       │   └── GET    /shared/          # Shared bookmarks
│       │
│       └── /dashboard/
│           ├── GET    /overview/         # Dashboard data
│           ├── GET    /widgets/          # Widget config
│           └── PATCH  /widgets/          # Update widget config
```

### 10.3 Authentication

- **Method**: JWT (Access Token + Refresh Token)
- **Access Token TTL**: 15 menit
- **Refresh Token TTL**: 7 hari
- **Header**: `Authorization: Bearer <token>`
- **Alternatif**: Session-based untuk web app (cookie)

### 10.4 Response Format

```json
{
  "status": "success",
  "data": { ... },
  "meta": {
    "page": 1,
    "per_page": 20,
    "total": 100,
    "total_pages": 5
  }
}

// Error
{
  "status": "error",
  "code": "VALIDATION_ERROR",
  "message": "Target value must be greater than 0",
  "errors": [
    {
      "field": "target_value",
      "message": "Must be greater than 0"
    }
  ]
}
```

---

## 11. Arsitektur Sistem

### 11.1 High-Level Architecture

```
                         ┌────────────┐
                         │   Nginx    │
                         │  (Reverse  │
                         │   Proxy)   │
                         └─────┬──────┘
                               │
                 ┌─────────────┼─────────────┐
                 │             │             │
          ┌──────┴──────┐ ┌───┴────┐ ┌──────┴──────┐
          │   Web App   │ │  API   │ │  Admin App  │
          │  (Next.js)  │ │(Next.js│ │  (Next.js)  │
          │  Port 3000  │ │  API   │ │  Port 3001  │
          │             │ │ Routes)│ │             │
          └─────────────┘ │Port 3000│ └─────────────┘
                          └───┬────┘
                              │
               ┌──────────────┼──────────────┐
               │              │              │
        ┌──────┴──────┐ ┌────┴─────┐ ┌──────┴──────┐
        │ PostgreSQL  │ │  Redis   │ │Queue Worker │
        │   (DB)      │ │ (Cache/  │ │  (BullMQ +  │
        │   Prisma    │ │ Session) │ │   Node.js)  │
        └─────────────┘ └──────────┘ └──────┬──────┘
                                            │
                                     ┌──────┴──────┐
                                     │   MinIO /   │
                                     │  S3 Storage │
                                     └─────────────┘
```

### 11.2 Komponen

| Komponen | Teknologi | Deskripsi |
|----------|-----------|-----------|
| **Web App** | Next.js 15+ (App Router) | Aplikasi utama untuk semua user dengan SSR/SSG |
| **Admin App** | Next.js 15+ | Panel admin untuk konfigurasi sistem |
| **API Backend** | Next.js 15+ API Routes + Server Actions | REST API, business logic, auth, mutations |
| **ORM** | Prisma 6 | Type-safe database access layer |
| **Database** | PostgreSQL 16 | Database utama dengan JSON support |
| **Cache** | Redis 7 | Session, caching, real-time |
| **Queue** | BullMQ + Redis | Background jobs (export, email, notifikasi) |
| **Storage** | MinIO / AWS S3 | File bukti dukung (PDF, images) |
| **Reverse Proxy** | Nginx | SSL termination, routing, rate limiting |

---

## 12. Tech Stack

### 12.1 Rekomendasi Utama

#### Backend

| Kategori | Teknologi | Alasan |
|----------|-----------|--------|
| **Framework** | Next.js 15+ (App Router) | Full-stack framework dengan Server Components, Server Actions, API Routes |
| **Runtime** | Node.js 22.x LTS | Modern JavaScript runtime |
| **Language** | TypeScript 5.x | Type safety di frontend dan backend |
| **API** | Next.js API Routes / Server Actions | RESTful API + server mutations |
| **Auth** | next-auth (Auth.js v5) | Authentication dengan session/JWT, OAuth providers |
| **ORM** | Prisma 6 | Type-safe ORM untuk PostgreSQL |
| **Queue** | BullMQ + Redis | Background jobs untuk export, email, notifikasi |
| **Database** | PostgreSQL 16 | JSON support, full-text search, UUID native |
| **Cache** | Redis 7 | Session, caching, rate limiting |
| **File Storage** | AWS SDK v3 / MinIO | S3-compatible storage |
| **PDF Generation** | React-PDF / Puppeteer | Generate laporan SKP dari React components |
| **Excel Export** | xlsx / exceljs | Export data ke XLSX/CSV |
| **Scheduler** | node-cron / BullMQ scheduled jobs | Cron jobs (reminder, cleanup) |
| **Validation** | Zod | Schema validation di client dan server |

#### Frontend

| Kategori | Teknologi | Alasan |
|----------|-----------|--------|
| **Framework** | Next.js 15+ (App Router) | SSR/SSG, Server Components, performance |
| **Language** | TypeScript 5.x | Type safety |
| **State Management** | Zustand / TanStack Query | Lightweight, server-state focused |
| **Data Fetching** | SWR | React hooks untuk data fetching dengan cache |
| **UI Framework** | Tailwind CSS 3.x | Utility-first CSS |
| **UI Components (Base)** | Headless UI + Radix UI | Unstyled, accessible components |
| **UI Components (High-level)** | shadcn/ui | Pre-built accessible components dengan Tailwind |
| **Forms** | React Hook Form 7.51 + Zod | Form validation dan state management |
| **Tables** | TanStack Table v8 | Spreadsheet-like data tables dengan sorting, filtering |
| **Charts** | Recharts 2.12 | Charting library untuk dashboard |
| **Rich Text Editor** | TipTap 2.22 | Editor untuk deskripsi dan komentar |
| **Drag & Drop** | @atlaskit/pragmatic-drag-and-drop | Modern drag-and-drop untuk Kanban |
| **Date Handling** | date-fns 4.1 | Date manipulation library |
| **Icons** | Lucide React | Icon library (1000+ icons) |
| **Color Picker** | react-color 2.19 | Color picker untuk kustomisasi |
| **Command Menu** | cmdk 1.0 | Command palette (⌘K) |
| **Themes** | next-themes 0.4 | Dark/light mode management |
| **Positioning** | Floating UI | Tooltip, popover positioning |

#### DevOps & Infrastructure

| Kategori | Teknologi |
|----------|-----------|
| **Container** | Docker + Docker Compose |
| **CI/CD** | GitHub Actions |
| **Monitoring** | Sentry (error tracking) |
| **Logging** | Winston / Pino + ELK (opsional) |
| **Deployment** | Docker Compose / Kubernetes |

---

## 13. UI/UX Requirements

### 13.1 Prinsip Desain

| Prinsip | Deskripsi |
|---------|-----------|
| **Simplicity** | Antarmuka bersih, tidak membingungkan, PNS non-teknis bisa pakai |
| **Consistency** | Pattern yang konsisten di seluruh aplikasi |
| **Accessibility** | WCAG 2.1 AA compliance, keyboard navigation |
| **Responsive** | Desktop-first, mobile-friendly |
| **Indonesian** | Bahasa Indonesia sebagai bahasa utama |
| **Government** | Tampilan profesional sesuai konteks instansi pemerintah |

### 13.2 UI Component Library

#### Base Components (Headless UI + Radix UI)

Aplikasi menggunakan komponen unstyled yang accessible sebagai foundation:

| Komponen | Library | Purpose |
|----------|---------|---------|
| **Menu/Dropdown** | Headless UI | Context menu, dropdown menu |
| **Dialog/Modal** | Headless UI / Radix UI | Modal dialogs |
| **Combobox/Select** | Headless UI | Searchable select |
| **Tabs** | Headless UI | Tab navigation |
| **Scroll Area** | Radix UI | Custom scrollbar |
| **Tooltip** | Floating UI + Radix UI | Tooltip positioning |

#### High-Level Components (shadcn/ui)

shadcn/ui menyediakan pre-styled components berbasis Radix UI + Tailwind:

- Button, Badge, Avatar
- Card, Sheet, Dialog
- Form, Input, Select, Checkbox, Radio
- Table, DataTable
- Alert, Toast
- Calendar, DatePicker
- Command (⌘K menu)

Keuntungan shadcn/ui:
- Copy-paste code ke project (bukan dependency)
- Fully customizable dengan Tailwind
- Accessible by default (WCAG 2.1 AA)
- TypeScript native

#### Specialized Components

| Kategori | Library | Komponen |
|----------|---------|----------|
| **Data Table** | TanStack Table v8 | Sortable, filterable, paginated tables |
| **Forms** | React Hook Form + Zod | Form state, validation, error handling |
| **Rich Text** | TipTap v2.22 | WYSIWYG editor untuk deskripsi IKI/RK |
| **Charts** | Recharts v2.12 | Line, Bar, Pie, Area charts untuk dashboard |
| **Drag & Drop** | @atlaskit/pragmatic-drag-and-drop | Kanban board, reordering |
| **Icons** | Lucide React | 1000+ consistent icons |
| **Date** | React Day Picker + date-fns | Calendar, date range picker |
| **Color** | react-color | Color picker untuk tema |
| **Emoji** | emoji-picker-react | Emoji selector |

#### Styling Approach

- **Tailwind CSS 3.x**: Utility-first CSS framework
- **CSS Variables**: Untuk theming (light/dark mode)
- **cn() helper**: Tailwind Merge untuk conditional classes
- **Responsive**: Mobile-first approach dengan Tailwind breakpoints

### 13.3 Halaman Utama

#### Dashboard (Home)

```
┌─────────────────────────────────────────────────────────────┐
│  [Logo] e-Kinerja SKP          [🔔 3] [👤 Ahmad, S.Kom]  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Selamat pagi, Ahmad! 👋                                    │
│  Periode: Tahun 2026 | Unit: Bidang Pelayanan              │
│                                                             │
│  ┌─────────────────────┐  ┌─────────────────────┐          │
│  │ 📊 Capaian Kinerja  │  │ 📋 Pending Actions  │          │
│  │                     │  │                     │          │
│  │  IKI-1: ████░ 78%  │  │ • 3 item perlu      │          │
│  │  IKI-2: ██████ 92% │  │   dilaporkan        │          │
│  │  IKI-3: ███░░ 65%  │  │ • 1 capaian perlu   │          │
│  │                     │  │   diverifikasi      │          │
│  │  Overall: 78.3%     │  │ • 2 deadline minggu │          │
│  └─────────────────────┘  │   ini               │          │
│                           └─────────────────────┘          │
│  ┌─────────────────────┐  ┌─────────────────────┐          │
│  │ 📅 Timeline         │  │ 🔔 Aktivitas Terbaru│          │
│  │                     │  │                     │          │
│  │ [Mini Gantt Chart]  │  │ • Atasan menyetujui │          │
│  │                     │  │   IKI-2 (2 jam lalu)│          │
│  │                     │  │ • Capaian Jan diubah│          │
│  │                     │  │   (kemarin)         │          │
│  └─────────────────────┘  └─────────────────────┘          │
└─────────────────────────────────────────────────────────────┘
```

#### Rencana Kinerja

```
┌─────────────────────────────────────────────────────────────┐
│  Rencana Kinerja Anggota                   [+ Tambah IKI]  │
│  Ahmad, S.Kom - Staf Pelayanan                              │
│  Periode: 2026 | Status: ● Disetujui                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─ IKI-01: Menyelesaikan Pengaduan Masyarakat ──────────┐ │
│  │  Linked: IKI Pimpinan "Kualitas Pelayanan" | Bobot: 40%│ │
│  │                                                        │ │
│  │  Target:                                               │ │
│  │  ├── Kuantitas: 200 pengaduan/bulan                    │ │
│  │  ├── Kualitas: 95% resolusi berhasil                   │ │
│  │  └── Waktu: Max 3 hari per pengaduan                   │ │
│  │                                                        │ │
│  │  Capaian Terkini: ████████░░ 82%                       │ │
│  │                                                        │ │
│  │  Item Pekerjaan:                                       │ │
│  │  ┌────┬──────────────────────┬─────────┬────────┐     │ │
│  │  │ ID │ Nama                 │ Status  │Deadline│     │ │
│  │  ├────┼──────────────────────┼─────────┼────────┤     │ │
│  │  │ 01 │ Handle via helpdesk  │●Proses  │ 30 Jan │     │ │
│  │  │ 02 │ Handle via email     │●Proses  │ 30 Jan │     │ │
│  │  │ 03 │ Laporan bulanan      │○Belum   │ 05 Feb │     │ │
│  │  └────┴──────────────────────┴─────────┴────────┘     │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                             │
│  ┌─ IKI-02: Pemeliharaan Sistem Informasi ───────────────┐ │
│  │  ...                                                   │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

#### Kanban Board (Item Pekerjaan)

```
┌─────────────────────────────────────────────────────────────┐
│  Item Pekerjaan    [List] [Kanban] [Spreadsheet] [Calendar] │
│  Filter: [Unit ▼] [Pegawai ▼] [Prioritas ▼] [🔍 Search]  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│ Belum Mulai (3)  │ Dalam Proses (5) │ Selesai (8) │ Verif  │
│ ──────────────── │ ──────────────── │ ──────────── │ ────── │
│ ┌──────────────┐ │ ┌──────────────┐ │ ┌──────────┐ │       │
│ │📋 Laporan    │ │ │📋 Handle     │ │ │✅ Rekap  │ │       │
│ │   Bulanan    │ │ │   Helpdesk   │ │ │   Data   │ │       │
│ │              │ │ │              │ │ │          │ │       │
│ │ 👤 Ahmad     │ │ │ 👤 Ahmad     │ │ │ 👤 Ahmad │ │       │
│ │ 📅 05 Feb    │ │ │ ████░ 75%    │ │ │ ✓ 100%  │ │       │
│ │ 🔴 High      │ │ │ 📅 30 Jan    │ │ │ 📅 15Jan│ │       │
│ └──────────────┘ │ └──────────────┘ │ └──────────┘ │       │
│ ┌──────────────┐ │ ┌──────────────┐ │              │       │
│ │📋 Update     │ │ │📋 Handle     │ │              │       │
│ │   SOP        │ │ │   Email      │ │              │       │
│ │ ...          │ │ │ ...          │ │              │       │
│ └──────────────┘ │ └──────────────┘ │              │       │
│                  │                  │              │       │
└─────────────────────────────────────────────────────────────┘
```

### 13.4 Mobile Responsive

- **Breakpoints**: 640px (sm), 768px (md), 1024px (lg), 1280px (xl)
- **Mobile**: Sidebar collapsible, single-column layout, bottom navigation
- **Tablet**: Two-column layout, side panel
- **Desktop**: Full layout dengan sidebar

---

## 14. Keamanan & Compliance

### 14.1 Authentication & Authorization

| Fitur | Implementasi |
|-------|-------------|
| Login | Email + Password (bcrypt hashing) |
| MFA | TOTP (Google Authenticator) - opsional |
| Session | JWT token dengan refresh rotation |
| RBAC | Role-based access control di setiap endpoint |
| Password Policy | Min 8 chars, uppercase, lowercase, number, special char |
| Account Lockout | Lock setelah 5 kali gagal login (30 menit) |
| Session Timeout | 30 menit idle timeout |

### 14.2 Data Protection

| Fitur | Implementasi |
|-------|-------------|
| Encryption at Rest | AES-256 untuk data sensitif |
| Encryption in Transit | TLS 1.3 (HTTPS) |
| SQL Injection | ORM parameterized queries |
| XSS | Content Security Policy, input sanitization |
| CSRF | CSRF token di setiap form |
| Rate Limiting | 100 requests/menit per user |
| Input Validation | Server-side validation di setiap endpoint |
| File Upload | Type validation, size limit, virus scan |

### 14.3 Audit & Compliance

| Fitur | Implementasi |
|-------|-------------|
| Audit Trail | Setiap perubahan tercatat (who, what, when, old/new value) |
| Data Retention | Konfigurabel per organisasi (default 5 tahun) |
| Access Log | Log setiap akses ke data sensitif |
| Export Control | Track setiap export data |
| Backup | Daily automated backup dengan retention policy |

---

## 15. Non-Functional Requirements

### 15.1 Performance

| Metrik | Target |
|--------|--------|
| Page Load Time | < 2 detik (first contentful paint) |
| API Response Time | < 500ms (p95) |
| Time to Interactive | < 3 detik |
| Concurrent Users | 1,000 (per instance) |
| Database Query | < 100ms (p95) |
| File Upload | < 10 detik untuk file 10MB |
| Export | < 30 detik untuk 10,000 records |

### 15.2 Scalability

| Aspek | Target |
|-------|--------|
| Users | 10,000+ per instance |
| Data | 1,000,000+ records |
| Storage | 500GB+ file storage |
| Concurrent | 500 concurrent users |

### 15.3 Availability

| Aspek | Target |
|-------|--------|
| Uptime | 99.5% (excl. maintenance) |
| Backup | Daily automated, 30-day retention |
| Recovery | RTO < 4 jam, RPO < 1 jam |
| Maintenance Window | Minggu 00:00-06:00 WIB |

### 15.4 Browser Support

| Browser | Versi Minimum |
|---------|---------------|
| Chrome | 90+ |
| Firefox | 90+ |
| Safari | 14+ |
| Edge | 90+ |

---

## 16. Roadmap & Milestone

### Phase 1: Foundation (Bulan 1-2)

| Sprint | Deliverable |
|--------|------------|
| Sprint 1 | Project setup, CI/CD, database schema, auth system |
| Sprint 2 | Organisasi & pegawai CRUD, unit kerja, role management |
| Sprint 3 | Periode kinerja, RK Pimpinan, IKI Pimpinan |
| Sprint 4 | Proyek management, cascading setup |

**Milestone 1**: Admin bisa setup organisasi, periode, dan RK Pimpinan

### Phase 2: Core SKP (Bulan 3-4)

| Sprint | Deliverable |
|--------|------------|
| Sprint 5 | RK Anggota, IKI Anggota, cascading link |
| Sprint 6 | Item pekerjaan, status workflow, assignment |
| Sprint 7 | Multiple views (List, Kanban, Spreadsheet) |
| Sprint 8 | Capaian & pelaporan, bukti dukung, kalkulasi otomatis |

**Milestone 2**: Pegawai bisa menyusun SKP dan melaporkan capaian

### Phase 3: Penilaian & Approval (Bulan 5-6)

| Sprint | Deliverable |
|--------|------------|
| Sprint 9 | Approval workflow (submit, review, approve, reject) |
| Sprint 10 | Penilaian SKP & perilaku kerja, predikat |
| Sprint 11 | Dashboard real-time, widget system |
| Sprint 12 | Notification system (in-app + email) |

**Milestone 3**: Siklus SKP lengkap end-to-end

### Phase 4: Analytics & Polish (Bulan 7-8)

| Sprint | Deliverable |
|--------|------------|
| Sprint 13 | Analytics & custom reporting |
| Sprint 14 | Export (PDF, Excel, CSV), laporan format BKN |
| Sprint 15 | Audit trail, command palette, keyboard shortcuts |
| Sprint 16 | Calendar view, Gantt chart, template IKI |

**Milestone 4**: Produk siap production

### Phase 5: Enhancement (Bulan 9+)

| Fitur | Deskripsi |
|-------|-----------|
| Mobile app | React Native / PWA |
| Integrasi SIMPEG | Sinkronisasi data pegawai |
| Integrasi e-Kinerja BKN | Sinkronisasi data kinerja nasional |
| AI-assisted | Rekomendasi IKI, analisis tren kinerja |
| Multi-bahasa | Dukungan bahasa daerah (opsional) |

---

## 17. Risiko & Mitigasi

| No | Risiko | Probabilitas | Dampak | Mitigasi |
|----|--------|-------------|--------|----------|
| 1 | Perubahan regulasi PermenPANRB | Medium | High | Desain modular, konfigurasi fleksibel untuk formula dan skala penilaian |
| 2 | User adoption rendah | High | High | UX yang sederhana, training, pilot project di 1 unit dulu |
| 3 | Data migration dari sistem lama | Medium | Medium | Import tool CSV/Excel, mapping template |
| 4 | Performance saat peak (akhir tahun) | Medium | High | Load testing, caching strategy, queue for heavy operations |
| 5 | Keamanan data pegawai | Low | Critical | Encryption, audit trail, penetration testing |
| 6 | Integration dengan sistem legacy | High | Medium | API-first design, webhook support |
| 7 | Scope creep | High | Medium | PRD sebagai reference, sprint-based delivery, change request process |

---

## 18. Glosarium

| Istilah | Definisi |
|---------|----------|
| **SKP** | Sasaran Kinerja Pegawai - dokumen perencanaan dan penilaian kinerja ASN |
| **ASN** | Aparatur Sipil Negara - pegawai pemerintah (PNS + PPPK) |
| **PNS** | Pegawai Negeri Sipil |
| **PPPK** | Pegawai Pemerintah dengan Perjanjian Kerja |
| **RK** | Rencana Kinerja - dokumen perencanaan target kinerja |
| **IKI** | Indikator Kinerja Individu - metrik terukur untuk menilai capaian |
| **PPK** | Pejabat Penilai Kinerja - atasan tertinggi yang menyetujui penilaian |
| **PIC** | Person In Charge - penanggung jawab proyek/program |
| **Cascading** | Proses menurunkan target dari pimpinan ke bawahan |
| **Predikat Kinerja** | Hasil akhir penilaian: Sangat Baik, Baik, Cukup, Kurang, Sangat Kurang |
| **Perilaku Kerja** | Aspek non-teknis: orientasi pelayanan, komitmen, inisiatif, kerja sama, kepemimpinan |
| **SIMPEG** | Sistem Informasi Manajemen Kepegawaian |
| **PermenPANRB** | Peraturan Menteri Pendayagunaan Aparatur Negara dan Reformasi Birokrasi |
| **BKN** | Badan Kepegawaian Negara |
| **JPT** | Jabatan Pimpinan Tinggi |
| **Aspek Target** | Dimensi pengukuran: Kuantitas, Kualitas, Waktu, Biaya |

---

> **Catatan**: PRD ini adalah dokumen hidup yang akan diperbarui seiring perkembangan kebutuhan dan feedback dari stakeholder. Versi terbaru selalu tersedia di repository project.

---

*Dokumen ini disusun berdasarkan analisis kebutuhan SKP ASN sesuai regulasi yang berlaku dan terinspirasi dari fitur-fitur best practice pada platform project management Plane (open-source).*
