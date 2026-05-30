# Plan A: Integrasi Struktur Data KIPAPP → Kinara

> **Status:** APPROVED — siap dieksekusi
> **Tanggal:** 2026-05-22
> **Dependensi:** Plan B ([2026-05-22-kipapp-sync-mechanism.md](./2026-05-22-kipapp-sync-mechanism.md)) menunggu Plan A selesai
> **Referensi payload:** [contoh_tim1.json](./contoh_tim1.json), [contoh_tim2.json](./contoh_tim2.json), [proyek.json](./proyek.json), [kipapp-scraping.md](./kipapp-scraping.md)

**Goal:** Menyiapkan schema dan pipeline ingest kinara agar data struktural dari KIPAPP (tim kerja, proyek, pegawai, RK) dapat diimpor secara idempotent via lightweight staging, tanpa mengorbankan fitur kustom kinara (Bahan library, Aktivitas dual-path, multi-PIC).

**Architecture:** One-way sync KIPAPP → Kinara. Payload mentah masuk `KipappRawPayload` (inbox generik), transform job upsert ke entity domain by `kipapp_*` external ID. Entity eksisting diperluas secara additive (M1–M2), lalu structural cleanup (M3) setelah backfill data lama.

**Tech Stack:** Next.js 15 App Router, TypeScript strict, Prisma 6, PostgreSQL 16, Zod, Vitest, Incremental V2 (`withErrorMapping`, composition root).

---

## 1. Keputusan Desain (Final)

| # | Keputusan | Detail |
|---|-----------|--------|
| 1 | Lightweight staging | 1 tabel `KipappRawPayload` + `KipappImportBatch` audit log. Bukan multi-tabel staging per entity. |
| 2 | Multi-wilayah | Model `Wilayah` (PROVINSI/KABUPATEN/KOTA) + `UnitKerja.wilayahId`. Seed awal: Kaltara provinsi + 5 kab/kota. |
| 3 | Periode & Wilayah | **Orthogonal** — dimensi independen, FK terpisah ke entity child. Bukan hierarki "di atas". |
| 4 | RKAnggota | Selalu di bawah **Proyek** (`proyekId` NOT NULL). Tidak langsung ke RKKetua. |
| 5 | Kegiatan | Di bawah Proyek. Dual-role: container Bahan + parent aktivitas (opsional). Boleh punya 0 RKAnggota (pure resource bucket). |
| 6 | Aktivitas dual-path | `rkAnggotaId` WAJIB + `kegiatanId` OPSIONAL. Drop `KegiatanRKAnggota`. Relasi Kegiatan↔RKAnggota derived dari Aktivitas. |
| 7 | Bahan | Library anak `UnitKerja` (lintas-periode). Attach ke Proyek (`ProyekBahan`) atau Kegiatan (`KegiatanBahan`). Aktivitas tidak punya Bahan. |
| 8 | Multi-PIC | Drop `Proyek.picId`. Model `ProyekPIC` dengan `isPrimary` (tepat 1 per proyek). |
| 9 | Master Jabatan | Model `Jabatan` + `Pegawai.jabatanId` FK additive. Kolom string `jabatan` lama dipertahankan sementara. |
| 10 | RK Individu KIPAPP | Metadata di `AnggotaRKAnggota.kipappRkId`, bukan di `RKAnggota`. |

---

## 2. Semantik KIPAPP vs Kinara

### 2.1 Hierarki KIPAPP (dari payload + telaah aplikasi langsung)

```mermaid
flowchart TB
  iku["IKU (RK Level 1 — Kepala BPS)"]
  rkk["RK Ketua (RK Level 2 — Ketua Tim)"]
  proyek["Proyek (wadah kerja, anchor ke RK Ketua)"]
  pegawai[Pegawai]
  rka["RK Anggota di kinara = anggota dalam Proyek"]
  rk_ind["RK Individu KIPAPP (id 2923xxx)<br/>komitmen kinerja pegawai"]

  iku --> rkk
  rkk --> proyek
  proyek --> rka
  rka --> pegawai
  pegawai -.-> rk_ind
  rk_ind -. "rollup ke" .-> rkk
```

**Fakta dari payload:**
- Endpoint `timkerja/matriks`: `rencanakinerja[]` per anggota berisi `id`, teks, `rkketuaid` — **tanpa** `proyekid`.
- Endpoint `/proyek`: proyek + `anggota[]` dengan `anggotaid`, `pegawaiid`, `isadmin`.
- RK Anggota di kinara = keanggotaan pegawai dalam proyek. RK Individu KIPAPP = komitmen tahunan, disimpan sebagai metadata cross-ref.

### 2.2 Hierarki Kinara (target)

```mermaid
flowchart LR
  subgraph master [Master]
    Wilayah
    UnitKerja
    Jabatan
    PeriodeKinerja
  end

  subgraph kinerja [Kinerja]
    IKU --> RKKetua --> Proyek
    Proyek --> RKAnggota
    Proyek --> Kegiatan
    Proyek --> ProyekPIC
    RKAnggota --> AnggotaRKAnggota
    RKAnggota --> Aktivitas
    Kegiatan -. "opsional" .-> Aktivitas
  end

  subgraph konten [Bahan]
    UnitKerja --> Bahan
    Bahan --> ProyekBahan
    Bahan --> KegiatanBahan
    Proyek --> ProyekBahan
    Kegiatan --> KegiatanBahan
  end

  Wilayah --> UnitKerja
```

### 2.3 Aktivitas dual-path

| Path | `rkAnggotaId` | `kegiatanId` | Use case |
|------|---------------|--------------|----------|
| 1 — Standalone | WAJIB | `NULL` | Task harian langsung di bawah RK Anggota tanpa fase Kegiatan |
| 2 — Via Kegiatan | WAJIB | terisi | Task dalam fase Kegiatan tertentu, dieksekusi RK Anggota tertentu |

**Aturan validasi (use case layer):** jika `kegiatanId` terisi, `Kegiatan.proyekId` harus sama dengan `RKAnggota.proyekId`. Return 422 jika mismatch.

**Query "anggota Kegiatan":** `SELECT DISTINCT rk_anggota_id FROM aktivitas WHERE kegiatan_id = :id AND deleted_at IS NULL`.

### 2.4 Bahan lintas-periode

```mermaid
flowchart LR
  unit[UnitKerja]
  bahan["Bahan (library)"]
  proyek[Proyek]
  kegiatan[Kegiatan]
  pb[ProyekBahan]
  kb[KegiatanBahan]

  unit --> bahan
  bahan --> pb
  bahan --> kb
  proyek --> pb
  kegiatan --> kb
```

- SOP/template/master dataset: upload 1x ke library UnitKerja, link ke banyak Proyek/Kegiatan lintas tahun.
- Foto kegiatan lapangan: upload, link ke 1 Kegiatan, selesai.
- UI: "Salin Bahan dari Kegiatan tahun lalu" → bulk-copy `KegiatanBahan` entries.

### 2.5 Multi-PIC (dari data sample 26 proyek)

| Jumlah admin di `anggota[]` | Jumlah proyek |
|-----------------------------|---------------|
| 0 admin | 20 (77%) |
| 1 admin | 2 (8%) |
| 2 admin | 4 (15%) |

Mapping ingest:
- `pegawaiidketua` (root payload) → `ProyekPIC { isPrimary: true, peran: "Ketua" }`
- Anggota `isadmin=1` → `ProyekPIC { isPrimary: false, peran: "Admin" }`

---

## 3. Perubahan Schema (`prisma/schema.prisma`)

### 3.1 Model baru (8)

#### `Wilayah`
```prisma
model Wilayah {
  id              String     @id @default(uuid())
  kipappWilayahId String?    @unique @map("kipapp_wilayah_id")
  kodeBps         String?    @unique @map("kode_bps")
  nama            String
  jenis           JenisWilayah
  parentId        String?    @map("parent_id")
  parent          Wilayah?   @relation("WilayahHierarchy", fields: [parentId], references: [id])
  children        Wilayah[]  @relation("WilayahHierarchy")
  unitKerja       UnitKerja[]
  createdAt       DateTime   @default(now()) @map("created_at")
  updatedAt       DateTime   @updatedAt @map("updated_at")
  deletedAt       DateTime?  @map("deleted_at")
  @@index([parentId])
  @@map("wilayah")
}

enum JenisWilayah { PROVINSI; KABUPATEN; KOTA }
```

#### `Jabatan`
```prisma
model Jabatan {
  id              String           @id @default(uuid())
  kipappJabatanId String?          @unique @map("kipapp_jabatan_id")
  nama            String
  jenisJabatan    JenisJabatan     @map("jenis_jabatan")
  kategori        KategoriJabatan? @map("kategori")
  rumpun          String?
  jenjang         String?
  kelasJabatan    Int?             @map("kelas_jabatan")
  eselon          String?
  isActive        Boolean          @default(true) @map("is_active")
  createdAt       DateTime         @default(now()) @map("created_at")
  updatedAt       DateTime         @updatedAt @map("updated_at")
  deletedAt       DateTime?        @map("deleted_at")
  pegawai         Pegawai[]
  @@map("jabatan")
}

enum KategoriJabatan {
  STRUKTURAL
  FUNGSIONAL_AHLI
  FUNGSIONAL_TERAMPIL
  PELAKSANA
  PIMPINAN
}
```

#### `Bahan`, `ProyekBahan`, `KegiatanBahan`
```prisma
model Bahan {
  id            String          @id @default(uuid())
  unitKerjaId   String          @map("unit_kerja_id")
  jenis         JenisBahan
  judul         String
  deskripsi     String?
  url           String?         @db.VarChar(2000)
  filePath      String?         @map("file_path") @db.VarChar(500)
  mimeType      String?         @map("mime_type")
  sizeBytes     BigInt?         @map("size_bytes")
  tags          String[]
  createdById   String?         @map("created_by_id")
  createdAt     DateTime        @default(now()) @map("created_at")
  updatedAt     DateTime        @updatedAt @map("updated_at")
  deletedAt     DateTime?       @map("deleted_at")
  unitKerja     UnitKerja       @relation(fields: [unitKerjaId], references: [id])
  proyekLinks   ProyekBahan[]
  kegiatanLinks KegiatanBahan[]
  @@index([unitKerjaId, jenis, deletedAt])
  @@map("bahan")
}

model ProyekBahan {
  id        String   @id @default(uuid())
  proyekId  String   @map("proyek_id")
  bahanId   String   @map("bahan_id")
  catatan   String?
  addedById String?  @map("added_by_id")
  addedAt   DateTime @default(now()) @map("added_at")
  proyek    Proyek   @relation(fields: [proyekId], references: [id], onDelete: Cascade)
  bahan     Bahan    @relation(fields: [bahanId], references: [id])
  @@unique([proyekId, bahanId])
  @@index([bahanId])
  @@map("proyek_bahan")
}

model KegiatanBahan {
  id         String   @id @default(uuid())
  kegiatanId String   @map("kegiatan_id")
  bahanId    String   @map("bahan_id")
  catatan    String?
  addedById  String?  @map("added_by_id")
  addedAt    DateTime @default(now()) @map("added_at")
  kegiatan   Kegiatan @relation(fields: [kegiatanId], references: [id], onDelete: Cascade)
  bahan      Bahan    @relation(fields: [bahanId], references: [id])
  @@unique([kegiatanId, bahanId])
  @@index([bahanId])
  @@map("kegiatan_bahan")
}

enum JenisBahan { LINK; DOKUMEN; FOTO; VIDEO; LAINNYA }
```

#### `ProyekPIC`
```prisma
model ProyekPIC {
  id        String   @id @default(uuid())
  proyekId  String   @map("proyek_id")
  pegawaiId String   @map("pegawai_id")
  isPrimary Boolean  @default(false) @map("is_primary")
  peran     String?
  catatan   String?
  addedById String?  @map("added_by_id")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  proyek    Proyek   @relation(fields: [proyekId], references: [id], onDelete: Cascade)
  pegawai   Pegawai  @relation(fields: [pegawaiId], references: [id])
  @@unique([proyekId, pegawaiId])
  @@index([pegawaiId])
  @@map("proyek_pic")
}
```

Partial unique index (raw SQL di migration M1):
```sql
CREATE UNIQUE INDEX proyek_pic_primary_unique
ON proyek_pic (proyek_id)
WHERE is_primary = true;
```

#### `KipappRawPayload` + `KipappImportBatch`
```prisma
model KipappRawPayload {
  id            String            @id @default(uuid())
  batchId       String            @map("batch_id")
  scope         String
  externalKey   String?           @map("external_key")
  payload       Json
  payloadHash   String            @map("payload_hash")
  receivedAt    DateTime          @map("received_at")
  processedAt   DateTime?         @map("processed_at")
  processStatus String?           @map("process_status")
  errorMessage  String?           @map("error_message")
  batch         KipappImportBatch @relation(fields: [batchId], references: [id])
  @@index([scope, processStatus])
  @@index([externalKey])
  @@index([payloadHash])
  @@map("kipapp_raw_payload")
}

model KipappImportBatch {
  id           String             @id @default(uuid())
  source       String
  scope        String
  startedAt    DateTime           @map("started_at")
  finishedAt   DateTime?          @map("finished_at")
  status       String
  rawCount     Int                @default(0) @map("raw_count")
  inserted     Int                @default(0)
  updated      Int                @default(0)
  skipped      Int                @default(0)
  failed       Int                @default(0)
  errorMessage String?            @map("error_message")
  errorDetails Json?              @map("error_details")
  createdById  String?            @map("created_by_id")
  createdAt    DateTime           @default(now()) @map("created_at")
  payloads     KipappRawPayload[]
  @@index([scope, startedAt])
  @@index([status])
  @@map("kipapp_import_batch")
}
```

### 3.2 Perubahan entity eksisting

| Entity | Perubahan |
|--------|-----------|
| `PeriodeKinerja` | + `kipappPeriodeId Int? @unique` |
| `UnitKerja` | + `kipappUnitKerjaId`, `kodeBps`, `jenisSatker`, `wilayahId` FK, relasi `bahan` |
| `Pegawai` | + `kipappPegawaiId`, `jabatanId` FK, `gelarDepan`, `gelarBelakang`, relasi `proyekPics` |
| `Tim` | + `kipappTimId`, `kipappLevel`, `unitKerjaId`, `periodeId` |
| `IKU` | + `kipappRkKetuaId`, `unitKerjaId` |
| `RKKetua` | + `kipappRkKetuaId` |
| `Proyek` | **DROP `picId`** (M3). + `kipappProyekId`, relasi `pics`, `bahan` |
| `RKAnggota` | Tidak berubah struktural (`proyekId` tetap NOT NULL). Drop relasi `kegiatan KegiatanRKAnggota[]` |
| `AnggotaRKAnggota` | + `kipappAnggotaId`, `kipappRkId` |
| `Kegiatan` | + `lokasi`, `output`, `metode`, `catatan`. + relasi `bahan`, `aktivitas`. Drop relasi `rkAnggota KegiatanRKAnggota[]` |
| `Aktivitas` | + `rkAnggotaId` (NOT NULL setelah M3), + `kegiatanId` (nullable). **DROP** `kegiatanRKAnggotaId` |
| `KegiatanRKAnggota` | **DIHAPUS** (M3) |

Enum baru: `JenisSatker { PROVINSI; KABKOTA }`

### 3.3 Seed data

**Wilayah Kaltara** (`prisma/seeds/wilayah-kaltara.ts`):

| kodeBps | nama | jenis | parent |
|---------|------|-------|--------|
| 6500 | Kalimantan Utara | PROVINSI | — |
| 6501 | Bulungan | KABUPATEN | 6500 |
| 6502 | Malinau | KABUPATEN | 6500 |
| 6503 | Nunukan | KABUPATEN | 6500 |
| 6504 | Tana Tidung | KABUPATEN | 6500 |
| 6571 | Tarakan | KOTA | 6500 |

**Jabatan** (`prisma/seeds/jabatan-kipapp-mapping.ts`) — ≥14 baris:

| kipappJabatanId | nama | jenisJabatan | kategori |
|-----------------|------|--------------|----------|
| 42 | Kepala BPS Provinsi | JPT | STRUKTURAL |
| 44 | Kepala Bagian Umum | ADMINISTRATOR | STRUKTURAL |
| 47 | Statistisi Pelaksana/Terampil | FUNGSIONAL | FUNGSIONAL_TERAMPIL |
| 50 | Statistisi Ahli Pertama | FUNGSIONAL | FUNGSIONAL_AHLI |
| 51 | Statistisi Ahli Muda | FUNGSIONAL | FUNGSIONAL_AHLI |
| 52 | Statistisi Ahli Madya | FUNGSIONAL | FUNGSIONAL_AHLI |
| 58 | Pranata Komputer Ahli Pertama | FUNGSIONAL | FUNGSIONAL_AHLI |
| 59 | Pranata Komputer Ahli Muda | FUNGSIONAL | FUNGSIONAL_AHLI |
| 123 | Arsiparis Ahli Pertama | FUNGSIONAL | FUNGSIONAL_AHLI |
| 169 | Analis Pengelolaan Keuangan APBN Ahli Muda | FUNGSIONAL | FUNGSIONAL_AHLI |
| 170 | Analis Pengelolaan Keuangan APBN Ahli Madya | FUNGSIONAL | FUNGSIONAL_AHLI |
| 192 | Pengelola Pengadaan Barang/Jasa Ahli Muda | FUNGSIONAL | FUNGSIONAL_AHLI |
| 199 | Pranata Keuangan APBN Pelaksana/Terampil | FUNGSIONAL | FUNGSIONAL_TERAMPIL |
| 206 | Pelaksana | PELAKSANA | PELAKSANA |

---

## 4. Pipeline Ingest

### 4.1 Alur

```mermaid
sequenceDiagram
  participant Admin
  participant API as POST /integrations/kipapp/import
  participant Batch as KipappImportBatch
  participant Raw as KipappRawPayload
  participant Transform as Transform Use Case
  participant Domain as Entity Domain

  Admin->>API: payload JSON + scope
  API->>Batch: create RUNNING
  API->>Raw: insert PENDING (payloadHash check)
  API->>Transform: trigger sync
  Transform->>Raw: read PENDING
  Transform->>Domain: validate zod + upsert by kipapp_* id
  Transform->>Raw: mark OK / ERROR
  Transform->>Batch: finish OK / PARTIAL
```

### 4.2 Scope & mapping

| Scope | Source | Target entities |
|-------|--------|-----------------|
| `tim_matriks` | `contoh_tim*.json`, API `/timkerja/matriks` | Wilayah, UnitKerja, PeriodeKinerja, Tim, AnggotaTim, Pegawai, Jabatan, IKU, RKKetua |
| `proyek` | `proyek.json`, API `/proyek` | Proyek, ProyekPIC, RKAnggota, AnggotaRKAnggota |

**Urutan wajib:** `tim_matriks` dulu, baru `proyek` (FK dependency).

### 4.3 Cross-ref RK Individu

Saat ingest `proyek`:
1. Untuk tiap anggota proyek, cari RK Individu di batch context `tim_matriks` by `pegawaiId` + `rkketuaid` proyek.
2. Kalau match unik → set `AnggotaRKAnggota.kipappRkId`.
3. Kalau ambiguous (pegawai sama di multiple proyek dalam RKKetua sama) → `NULL` + log warning di `KipappImportBatch.errorDetails`.

### 4.4 Idempotency & replay

- **Idempotency:** `payloadHash` (SHA-256) — kalau hash sama dengan record OK sebelumnya, skip (`skipped++`).
- **Replay:** `POST /api/v1/integrations/kipapp/raw-payloads/[id]/reprocess` — jalankan transform lagi, upsert by external_id tanpa duplikat.

---

## 5. Rencana Migrasi (3 langkah)

### M1 — `kipapp_master_tables_and_bahan` (additive, zero risk)

- Create: `wilayah`, `jabatan`, `bahan`, `proyek_bahan`, `kegiatan_bahan`, `proyek_pic`, `kipapp_raw_payload`, `kipapp_import_batch`
- Create enums: `JenisWilayah`, `KategoriJabatan`, `JenisBahan`, `JenisSatker`
- Create partial unique index `proyek_pic_primary_unique`

### M2 — `kipapp_external_ids_and_dual_path_columns` (additive, nullable)

- Add `kipapp_*` columns ke 8 entity eksisting
- Add scoping: `unit_kerja.wilayah_id`, `tim.unit_kerja_id`, `tim.periode_id`, `iku.unit_kerja_id`, `pegawai.jabatan_id`, dll.
- Add `anggota_rk_anggota.kipapp_anggota_id`, `kipapp_rk_id`
- Add Kegiatan info: `lokasi`, `output`, `metode`, `catatan`
- Add Aktivitas: `rk_anggota_id` (nullable), `kegiatan_id` (nullable)

### M3 — `kipapp_data_backfill_and_legacy_drop` (structural)

```sql
-- Backfill Aktivitas dari junction lama
UPDATE aktivitas a
SET rk_anggota_id = kra.rk_anggota_id,
    kegiatan_id = kra.kegiatan_id
FROM kegiatan_rk_anggota kra
WHERE a.kegiatan_rk_anggota_id = kra.id;

ALTER TABLE aktivitas ALTER COLUMN rk_anggota_id SET NOT NULL;
ALTER TABLE aktivitas DROP COLUMN kegiatan_rk_anggota_id;

-- Backfill ProyekPIC dari pic_id lama
INSERT INTO proyek_pic (id, proyek_id, pegawai_id, is_primary, created_at, updated_at)
SELECT gen_random_uuid(), id, pic_id, true, now(), now()
FROM proyek WHERE deleted_at IS NULL AND pic_id IS NOT NULL;

ALTER TABLE proyek DROP COLUMN pic_id;

-- Drop legacy junction
DROP TABLE kegiatan_rk_anggota;
```

**Peringatan:** backup production sebelum M3. Dev/staging: `npm run db:reset && npm run db:seed`.

---

## 6. File Map (Create / Modify)

### 6.1 Prisma

| Aksi | Path |
|------|------|
| Modify | `prisma/schema.prisma` |
| Create | `prisma/migrations/<ts>_kipapp_master_tables_and_bahan/migration.sql` |
| Create | `prisma/migrations/<ts>_kipapp_external_ids_and_dual_path_columns/migration.sql` |
| Create | `prisma/migrations/<ts>_kipapp_data_backfill_and_legacy_drop/migration.sql` |
| Create | `prisma/seeds/wilayah-kaltara.ts` |
| Create | `prisma/seeds/jabatan-kipapp-mapping.ts` |
| Modify | `prisma/seed.ts` — import seed baru |

### 6.2 Core — entities

| Create | `src/core/entities/Wilayah.ts` |
| Create | `src/core/entities/Jabatan.ts` |
| Create | `src/core/entities/Bahan.ts` |
| Create | `src/core/entities/ProyekPIC.ts` |
| Create | `src/core/entities/KipappRawPayload.ts` |
| Create | `src/core/entities/KipappImportBatch.ts` |
| Modify | `src/core/entities/Aktivitas.ts` — dual-path |
| Modify | `src/core/entities/Proyek.ts` — drop picId, add pics |
| Delete | `src/core/entities/KegiatanRKAnggota.ts` (jika ada) |

### 6.3 Core — repositories

| Create | `src/core/repositories/IWilayahRepository.ts` |
| Create | `src/core/repositories/IJabatanRepository.ts` |
| Create | `src/core/repositories/IBahanRepository.ts` |
| Create | `src/core/repositories/IProyekPICRepository.ts` |
| Create | `src/core/repositories/IKipappRawPayloadRepository.ts` |
| Create | `src/core/repositories/IKipappImportBatchRepository.ts` |
| Modify | `src/core/repositories/IAktivitasRepository.ts` |
| Modify | `src/core/repositories/IProyekRepository.ts` |
| Delete | `src/core/repositories/IKegiatanRKAnggotaRepository.ts` (jika ada) |

### 6.4 Core — use cases

| Domain | Use cases |
|--------|-----------|
| `wilayah/` | Create, Get, List, Update, Delete |
| `jabatan/` | Create, Get, List, Update, Delete |
| `bahan/` | Create, Get, List, Update, Delete, AttachToProyek, AttachToKegiatan, DetachFromProyek, DetachFromKegiatan |
| `proyek-pic/` | AddPIC, RemovePIC, SetAsPrimary, ListByProyek |
| `aktivitas/` | Refactor Create, Update — dual-path validation |
| `integration/kipapp/` | ReceiveRawPayload, TransformTimMatriks, TransformProyek, StartImportBatch, FinishImportBatch, ReprocessRawPayload |

### 6.5 Infrastructure

| Create | `PrismaWilayahRepository.ts`, `PrismaJabatanRepository.ts`, `PrismaBahanRepository.ts`, `PrismaProyekPICRepository.ts`, `PrismaKipappRawPayloadRepository.ts`, `PrismaKipappImportBatchRepository.ts` |
| Modify | `PrismaPegawaiRepository.ts`, `PrismaUnitKerjaRepository.ts`, `PrismaTimRepository.ts`, `PrismaKegiatanRepository.ts`, `PrismaProyekRepository.ts`, `PrismaAktivitasRepository.ts` |
| Delete | `PrismaKegiatanRKAnggotaRepository.ts` (jika ada) |

### 6.6 Application V2

| Create | `src/application/composition/wilayah.ts`, `jabatan.ts`, `bahan.ts`, `proyek-pic.ts`, `kipapp.ts` |
| Modify | `src/application/composition/kegiatan.ts`, `aktivitas.ts`, `proyek.ts` |

### 6.7 API routes

| Create | `/api/v1/wilayah`, `/api/v1/jabatan`, `/api/v1/bahan` |
| Create | `/api/v1/proyek/[id]/bahan`, `/api/v1/kegiatan/[id]/bahan` |
| Create | `/api/v1/proyek/[id]/pic` |
| Create | `/api/v1/integrations/kipapp/import`, `batches`, `raw-payloads/[id]/reprocess` |
| Modify | `/api/v1/aktivitas` — `rkAnggotaId` + optional `kegiatanId` |
| Modify | `/api/v1/proyek` — `primaryPicPegawaiId` bukan `picId` |
| Delete | `/api/v1/kegiatan/[id]/rk-anggota` (jika ada) |

### 6.8 Validation

| Create | `src/shared/validations/{wilayah,jabatan,bahan,proyek-pic,kipapp}.validation.ts` |
| Modify | `aktivitas.validation.ts`, `proyek.validation.ts` |

### 6.9 Presentation

| Create | Hooks: `use-wilayah`, `use-jabatan`, `use-bahan`, `use-proyek-pic`, `use-proyek-bahan`, `use-kegiatan-bahan`, `use-kipapp-import` |
| Create | Pages: `/wilayah`, `/jabatan`, `/bahan`, `/admin/kipapp` |
| Modify | `/proyek/[id]` — tab PIC, Bahan, Kegiatan |
| Modify | Kegiatan detail — tab Bahan, field info baru |
| Modify | Aktivitas form — `rkAnggotaId` + `kegiatanId` opsional |

### 6.10 Tests

| Create | `tests/api/{wilayah,jabatan,bahan,proyek-pic}.test.ts` |
| Create | `tests/api/integrations-kipapp.test.ts` |
| Create | `tests/integration/kipapp/transform-tim-matriks.test.ts` |
| Create | `tests/integration/kipapp/transform-proyek.test.ts` |
| Create | `tests/integration/aktivitas-dual-path.test.ts` |
| Create | `tests/integration/bahan-attach-proyek-kegiatan.test.ts` |
| Create | `tests/fixtures/kipapp/{contoh_tim1,contoh_tim2,proyek}.json` |
| Modify | Tests eksisting Aktivitas, Proyek |

### 6.11 Dokumentasi (wajib di PR yang sama)

| Modify | `docs/ARCHITECTURE.md` — Master Data, Bahan Library, Integrations/KIPAPP, Aktivitas Dual-Path, Multi-PIC |
| Modify | `CLAUDE.md` — tabel domain, hierarki kinerja, authorization |
| Modify | `GUIDE.md` — seed, import JSON, replay, attach Bahan, set primary PIC |
| Modify | `docs/database.md` — ERD baru |

---

## 7. Task-by-Task Implementation Order

### Task 1: Schema M1 + Seed Wilayah/Jabatan
- [ ] Tambah model baru di `schema.prisma` (M1 scope)
- [ ] Generate & apply migration M1
- [ ] Tulis seed `wilayah-kaltara.ts`, `jabatan-kipapp-mapping.ts`
- [ ] Verifikasi: `npm run db:migrate && npm run db:seed`

### Task 2: Schema M2 (external IDs + dual-path columns)
- [ ] Tambah kolom `kipapp_*`, scoping, Kegiatan info, Aktivitas columns
- [ ] Generate & apply migration M2
- [ ] Verifikasi: data lama tetap valid, `npm run db:generate`

### Task 3: Domain entities + repositories (Wilayah, Jabatan, Bahan, ProyekPIC)
- [ ] Entity classes + repository interfaces + Prisma implementations
- [ ] CRUD use cases + composition roots
- [ ] API routes + Zod validation
- [ ] Tests: `tests/api/{wilayah,jabatan,bahan,proyek-pic}.test.ts`

### Task 4: KIPAPP ingest pipeline
- [ ] `KipappRawPayload` + `KipappImportBatch` entities/repos
- [ ] `ReceiveRawPayload`, `TransformTimMatriks`, `TransformProyek` use cases
- [ ] Zod schema payload KIPAPP (`kipapp.validation.ts`)
- [ ] API: `/integrations/kipapp/import`, `batches`, `reprocess`
- [ ] Copy fixtures ke `tests/fixtures/kipapp/`
- [ ] Tests: `transform-tim-matriks`, `transform-proyek`, `integrations-kipapp`

### Task 5: Aktivitas dual-path + drop KegiatanRKAnggota (M3)
- [ ] Refactor `Aktivitas` entity, repository, use cases
- [ ] Update API routes + validation
- [ ] Apply migration M3 (backfill + drop)
- [ ] Update/remove KegiatanRKAnggota code paths
- [ ] Tests: `aktivitas-dual-path.test.ts`
- [ ] Update tests eksisting

### Task 6: Proyek multi-PIC (M3 overlap)
- [ ] `ProyekPIC` use cases (Add, Remove, SetAsPrimary)
- [ ] Update Proyek create/update (primaryPicPegawaiId)
- [ ] Update Proyek detail UI — tab PIC
- [ ] Update ingest TransformProyek untuk ProyekPIC mapping
- [ ] Tests: multi-PIC di `transform-proyek.test.ts`

### Task 7: Bahan attach UI + Kegiatan info fields
- [ ] API attach/detach ProyekBahan, KegiatanBahan
- [ ] Hooks + UI: `/bahan` library, tab Bahan di Proyek/Kegiatan
- [ ] Kegiatan info fields di form + detail
- [ ] Tests: `bahan-attach-proyek-kegiatan.test.ts`

### Task 8: Admin UI + dokumentasi
- [ ] `/admin/kipapp` — upload JSON, batch history, replay
- [ ] Update `ARCHITECTURE.md`, `CLAUDE.md`, `GUIDE.md`, `database.md`
- [ ] Final verification: lint, type-check, full test suite

---

## 8. Acceptance Criteria

1. `npm run db:migrate` — 3 migrasi sekuensial tanpa error. `npm run db:generate` sukses.
2. Seed Wilayah Kaltara (6 baris) + Jabatan (≥14 baris) sukses.
3. Data lama ter-migrate: Aktivitas punya `rk_anggota_id`, Proyek punya ProyekPIC primary, `kegiatan_rk_anggota` dihapus.
4. Import `contoh_tim2.json` scope=`tim_matriks`: Wilayah 1, UnitKerja 1, Tim 1, AnggotaTim 22, Pegawai 22, RKKetua 4, batch OK.
5. Import `proyek.json` scope=`proyek`: Proyek 26, ProyekPIC ~30 (26 primary + 4 co-admin), RKAnggota per pegawai, AnggotaRKAnggota ratusan baris.
6. Idempotent: re-import payload identik → skipped, tidak duplikat.
7. Replay raw payload → upsert tanpa duplikat.
8. Bahan: create di UnitKerja, attach ke Proyek + Kegiatan, reuse lintas tahun (1 Bahan, 2 link).
9. Aktivitas path 1 (`kegiatanId: null`) dan path 2 (`kegiatanId` filled, proyek match) OK; mismatch → 422.
10. Multi-PIC: add/remove/set primary, partial unique index enforce 1 primary.
11. UI: `/wilayah`, `/jabatan`, `/bahan`, `/admin/kipapp`, Proyek tabs PIC+Bahan+Kegiatan.
12. `npm run lint && npm run type-check && npm test` hijau.
13. Dokumentasi mutakhir.

---

## 9. Open Questions (ditunda ke implementasi)

| # | Pertanyaan | Default |
|---|------------|---------|
| 1 | Cross-ref RK Individu ambiguous | NULL + log warning |
| 2 | Bahan visibility lintas-UnitKerja | PRIVATE per UnitKerja |
| 3 | Storage adapter Bahan | Disk lokal `storage/bahan/<unitKerjaId>/<uuid>.<ext>` |
| 4 | Field info Kegiatan cukup 4? | `lokasi`, `output`, `metode`, `catatan` — tambah belakangan kalau perlu |
| 5 | Validasi dual-path di DB trigger? | Use case layer saja |

---

## 10. Out of Scope (Plan A)

- HTTP client / auth KIPAPP (→ Plan B)
- Scheduler / cron sync otomatis (→ Plan B)
- Conflict resolution policy runtime (→ Plan B)
- Two-way sync Kinara → KIPAPP
- UI polish beyond minimal functional tabs


## 11. Future work (tracking)

- [ ] UI `/admin/kipapp` — upload JSON, batch history, replay
- [ ] Sync mechanism (Plan B) — `docs/plan/2026-05-22-kipapp-sync-mechanism.md`
- [ ] Halaman admin `/wilayah`, `/jabatan` (API CRUD sudah tersedia)
- [ ] Cleanup legacy `KegiatanRKAnggota` (hooks/routes compat)
- [ ] Import test penuh `proyek.json` (26 proyek)
- [ ] UI tab kelola multi-PIC di detail proyek
