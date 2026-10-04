# Basis data — Kinara

## Overview

PostgreSQL 16 dari Compose; Prisma CLI/client 7.8.0 dengan `@prisma/adapter-pg` 7.10.0. Authority: [schema.prisma](../prisma/schema.prisma), SQL migration dan [prisma.config.ts](../prisma.config.ts). Client digenerate ke `src/infrastructure/database/prisma/generated/`; import singleton runtime, bukan new client pada route. Tabel di bawah memakai nama schema aktif, bukan model pendahulu.

## Entity relationship diagram

Diagram ringkas foreign-key utama dari schema; kardinalitas balik/aturan cascade lengkap tetap dibaca di schema.

```mermaid
erDiagram
    User ||--o{ Account : "user"
    User ||--o{ Session : "user"
    Wilayah |o--o{ Wilayah : "parent"
    User |o--o{ UnitKerja : "createdBy"
    User |o--o{ UnitKerja : "kepala"
    Wilayah |o--o{ UnitKerja : "wilayah"
    UnitKerja |o--o{ UnitKerja : "induk"
    Pegawai |o--o{ Pegawai : "atasan"
    UnitKerja ||--o{ Pegawai : "unitKerja"
    Jabatan |o--o{ Pegawai : "jabatanRef"
    User ||--o{ Pegawai : "user"
    Pegawai ||--o{ DeviceToken : "pegawai"
    Pegawai ||--o{ DeadlineNotificationDelivery : "pegawai"
    User |o--o{ PeriodeKinerja : "createdBy"
    UnitKerja |o--o{ Tim : "unitKerja"
    PeriodeKinerja |o--o{ Tim : "periode"
    Tim |o--o{ Tim : "indukTim"
    Pegawai ||--o{ AnggotaTim : "pegawai"
    Tim ||--o{ AnggotaTim : "tim"
    PeriodeKinerja ||--o{ IKU : "periode"
    Tim |o--o{ IKU : "tim"
    UnitKerja |o--o{ IKU : "unitKerja"
    IKU |o--o{ IKU : "indukIku"
    IKU ||--o{ RKKetua : "iku"
    Tim ||--o{ RKKetua : "tim"
    RKKetua ||--o{ Proyek : "rkKetua"
    Proyek ||--o{ ProyekPIC : "proyek"
    Pegawai ||--o{ ProyekPIC : "pegawai"
    Proyek ||--o{ RKAnggota : "proyek"
    Pegawai ||--o{ AnggotaRKAnggota : "pegawai"
    RKAnggota ||--o{ AnggotaRKAnggota : "rkAnggota"
    Proyek ||--o{ Kegiatan : "proyek"
    RKAnggota ||--o{ Aktivitas : "rkAnggota"
    Kegiatan |o--o{ Aktivitas : "kegiatan"
    SiklusPenugasan |o--o{ Aktivitas : "siklus"
    KategoriPekerjaan |o--o{ Aktivitas : "kategoriPekerjaan"
    Pegawai |o--o{ Aktivitas : "approvedBy"
    Pegawai |o--o{ Aktivitas : "dinilaiBy"
    Aktivitas |o--o{ Aktivitas : "carryOverFrom"
    Tim ||--o{ SiklusPenugasan : "tim"
    PeriodeKinerja |o--o{ SiklusPenugasan : "periodeKinerja"
    Pegawai |o--o{ SiklusPenugasan : "releasedBy"
    Aktivitas ||--o{ AktivitasLampiran : "aktivitas"
    Pegawai |o--o{ AktivitasLampiran : "verifiedBy"
    Pegawai |o--o{ AktivitasLampiran : "uploadedBy"
    Pegawai ||--o{ StagedUpload : "pegawai"
    AktivitasLampiran |o--o{ StagedUpload : "lampiran"
    UnitKerja ||--o{ Bahan : "unitKerja"
    Proyek ||--o{ ProyekBahan : "proyek"
    Bahan ||--o{ ProyekBahan : "bahan"
    Kegiatan ||--o{ KegiatanBahan : "kegiatan"
    Bahan ||--o{ KegiatanBahan : "bahan"
    Tim ||--o{ TimBahan : "tim"
    Bahan ||--o{ TimBahan : "bahan"
    Tim ||--o{ PenugasanTarget : "sumberTim"
    Tim ||--o{ PenugasanTarget : "targetTim"
    IKU |o--o{ PenugasanTarget : "iku"
    RKKetua |o--o{ PenugasanTarget : "rkKetuaSumber"
    KipappImportBatch ||--o{ KipappRawPayload : "batch"
    User ||--o{ ActivityLog : "actor"
    User ||--o{ Notification : "user"
    PeriodeKinerja |o--o{ LaporanBulanan : "periode"
    Tim |o--o{ LaporanBulanan : "tim"
    Pegawai |o--o{ LaporanBulanan : "pegawai"
```

## Tables

| Tabel fisik / model | Fungsi | PK dan unique aktif |
|---|---|---|
| users / `User` | Akun, identitas dan autentikasi | `id                    String           @id @default(uuid()); email                 String           @unique` |
| accounts / `Account` | Akun provider NextAuth | `id                String  @id @default(uuid()); @@unique([provider, providerAccountId])` |
| sessions / `Session` | Sesi NextAuth | `id           String   @id @default(uuid()); sessionToken String   @unique @map("session_token")` |
| wilayah / `Wilayah` | Master wilayah | `id              String       @id @default(uuid()); kipappWilayahId String?      @unique @map("kipapp_wilayah_id"); kodeBps         String?      @unique @map("kode_bps")` |
| unit_kerja / `UnitKerja` | Unit organisasi dan relasi kepala | `id                String       @id @default(uuid()); slug              String?      @unique; kipappUnitKerjaId String?      @unique @map("kipapp_unit_kerja_id"); menaraUnitKerjaId String?      @unique @map("menara_unit_kerja_id")` |
| jabatan / `Jabatan` | Master jabatan | `id              String           @id @default(uuid()); kipappJabatanId String?          @unique @map("kipapp_jabatan_id")` |
| pegawai / `Pegawai` | Profil pegawai, role dan hubungan atasan/unit | `id                        String                         @id @default(uuid()); userId                    String                         @unique @map("user_id"); nip                       String                         @unique; nipBps                    String?                        @unique @map("nip_bps"); kipappPegawaiId           String?                        @unique @map("kipapp_pegawai_id"); menaraPegawaiId           String?                        @unique @map("menara_pegawai_id")` |
| menara_sync_state / `MenaraSyncState` | Cursor, lease, fencing/run token dan hasil sync Menara | `id            String           @id @default("menara")` |
| device_tokens / `DeviceToken` | Token push perangkat pegawai | `id        String         @id @default(uuid()); token     String         @unique @db.VarChar(2048)` |
| deadline_notification_deliveries / `DeadlineNotificationDelivery` | Ledger idempotensi notifikasi deadline | `id            String                             @id @default(uuid()); @@unique([pegawaiId, dueDate])` |
| periode_kinerja / `PeriodeKinerja` | Periode dan status kinerja | `id              String            @id @default(uuid()); kipappPeriodeId Int?              @unique @map("kipapp_periode_id")` |
| tim / `Tim` | Tim dan status aktif | `id              String            @id @default(uuid()); kipappTimId     String?           @unique @map("kipapp_tim_id")` |
| anggota_tim / `AnggotaTim` | Membership pegawai-tim, ketua dan anggota | `id        String    @id @default(uuid())` |
| iku / `IKU` | Indikator kinerja dan target | `id              String            @id @default(uuid()); kipappRkKetuaId String?           @unique @map("kipapp_rk_ketua_id")` |
| rk_ketua / `RKKetua` | Rencana kinerja ketua per IKU/tim | `id              String            @id @default(uuid()); kipappRkKetuaId String?           @unique @map("kipapp_rk_ketua_id")` |
| proyek / `Proyek` | Proyek implementasi rencana | `id             String        @id @default(uuid()); kipappProyekId String?       @unique @map("kipapp_proyek_id")` |
| proyek_pic / `ProyekPIC` | PIC proyek M2M dan flag primary | `id        String   @id @default(uuid()); @@unique([proyekId, pegawaiId])` |
| rk_anggota / `RKAnggota` | Rencana anggota per proyek | `id          String             @id @default(uuid())` |
| anggota_rk_anggota / `AnggotaRKAnggota` | Membership rencana anggota M2M | `id              String    @id @default(uuid()); kipappAnggotaId String?   @unique @map("kipapp_anggota_id"); kipappRkId      String?   @unique @map("kipapp_rk_id")` |
| kegiatan / `Kegiatan` | Kegiatan proyek | `id          String          @id @default(uuid())` |
| aktivitas / `Aktivitas` | Aktivitas pada RK Anggota, kegiatan opsional | `id                   String                 @id @default(uuid())` |
| siklus_penugasan / `SiklusPenugasan` | Siklus/rilis penugasan dan snapshot | `id                 String          @id @default(uuid())` |
| kategori_pekerjaan / `KategoriPekerjaan` | Master kategori pekerjaan | `id                String      @id @default(uuid())` |
| aktivitas_lampiran / `AktivitasLampiran` | Bukti dan status review aktivitas | `id               String         @id @default(uuid())` |
| staged_uploads / `StagedUpload` | Upload staged, quota/ownership dan single-use claim | `id               String   @id @default(uuid()); storedPath       String   @unique @map("stored_path") @db.VarChar(500); lampiranId       String?  @unique @map("lampiran_id")` |
| bahan / `Bahan` | Referensi bahan | `id            String          @id @default(uuid())` |
| proyek_bahan / `ProyekBahan` | Bahan proyek | `id        String   @id @default(uuid()); @@unique([proyekId, bahanId])` |
| kegiatan_bahan / `KegiatanBahan` | Bahan kegiatan | `id         String   @id @default(uuid()); @@unique([kegiatanId, bahanId])` |
| tim_bahan / `TimBahan` | Bahan tim | `id        String   @id @default(uuid()); @@unique([timId, bahanId])` |
| penugasan_target / `PenugasanTarget` | Target periodik dan revisi | `id              String          @id @default(uuid())` |
| kipapp_raw_payload / `KipappRawPayload` | Payload impor KIPAPP dan hash deduplikasi | `id            String            @id @default(uuid())` |
| kipapp_import_batch / `KipappImportBatch` | Batch dan counter/status hasil impor | `id           String             @id @default(uuid())` |
| activity_logs / `ActivityLog` | Audit field-level; writer Pegawai prototype | `id         String   @id @default(uuid())` |
| notifications / `Notification` | Notifikasi in-app | `id        String   @id @default(uuid())` |
| laporan_bulanan / `LaporanBulanan` | Laporan bulanan pegawai | `id                 String        @id @default(uuid())` |

Keunikan aktif tambahan berada pada SQL partial indexes, bukan semua terlihat sebagai `@@unique`. `Aktivitas` menggantikan model lama task_items; proyek multi-PIC memakai ProyekPIC, RKAnggota multi-pegawai memakai AnggotaRKAnggota. Relasi Kegiatan↔RKAnggota derived dari aktivitas.

## Enums

- `MenaraSyncStatus`: `IDLE`, `RUNNING`, `SUCCEEDED`, `FAILED`.
- `DevicePlatform`: `ANDROID`.
- `DeadlineNotificationDeliveryStatus`: `PENDING`, `SENT`, `FAILED`.
- `OrganizationRole`: `PPK`, `ADMIN_HR`, `ATASAN`, `PEGAWAI`, `AUDITOR`.
- `JenisJabatan`: `JPT`, `ADMINISTRATOR`, `PENGAWAS`, `PELAKSANA`, `FUNGSIONAL`.
- `StatusPegawai`: `AKTIF`, `CUTI`, `PENSIUN`, `PINDAH`, `NON_AKTIF`.
- `JenisPeriode`: `TAHUNAN`, `BULANAN`.
- `PeriodeStatus`: `DRAFT`, `AKTIF`, `PENILAIAN`, `SELESAI`, `LOCKED`.
- `RKStatus`: `DRAFT`, `DIAJUKAN`, `DISETUJUI`, `REVISI`, `FINAL`.
- `StatusProyek`: `DRAFT`, `BERJALAN`, `SELESAI`, `DIBATALKAN`.
- `StatusAktivitas`: `TODO`, `IN_PROGRESS`, `REVIEW`, `REVIEWED`, `REVISI`, `DONE`, `BLOCKED`.
- `RentangNilaiAktivitas`: `NILAI_95_100`, `NILAI_90_95`, `NILAI_85_90`, `NILAI_80_85`, `NILAI_75_80`, `NILAI_70_75`.
- `JenisSiklus`: `MINGGUAN`, `BULANAN`.
- `StatusSiklus`: `DRAFT`, `DIRILIS`, `BERJALAN`, `DITUTUP`.
- `OriginAktivitas`: `TOP_DOWN`, `BOTTOM_UP`.
- `ApprovalStatus`: `USULAN`, `DISETUJUI`, `DITOLAK`.
- `TipePeriode`: `PERIODIK`, `LINTAS_PERIODE`.
- `StatusLampiran`: `PENDING`, `APPROVED`, `REJECTED`.
- `JenisAktivitas`: `LAPORAN`, `PRESENTASI`, `RAPAT_KOORDINASI`, `DOKUMEN_ADMINISTRASI`, `PENGAWASAN_LAPANGAN`.
- `SatuanTarget`: `DOKUMEN`, `KEGIATAN`, `LAPORAN`, `ORANG`.
- `JenisWilayah`: `PROVINSI`, `KABUPATEN`, `KOTA`.
- `KategoriJabatan`: `STRUKTURAL`, `FUNGSIONAL_AHLI`, `FUNGSIONAL_TERAMPIL`, `PELAKSANA`, `PIMPINAN`.
- `JenisBahan`: `LINK`, `DOKUMEN`, `FOTO`, `VIDEO`, `LAINNYA`.
- `BahanScope`: `PERSONAL`, `UNIT`.
- `JenisSatker`: `PROVINSI`, `KABKOTA`.
- `StatusPenurunan`: `DITUGASKAN`, `DITERIMA`, `USULAN_REVISI`, `DISETUJUI`, `DITOLAK`.
- `LaporanScope`: `TIM`, `PEGAWAI`.
- `LaporanStatus`: `DRAFT`, `FINAL`.

## Indexing strategy

Index deklaratif aktif:

| Model | Index |
|---|---|
| `Wilayah` | `@@index([parentId])` |
| `UnitKerja` | `@@index([code, deletedAt])` · `@@index([indukId, deletedAt])` |
| `Pegawai` | `@@index([unitKerjaId, deletedAt])` · `@@index([status, deletedAt])` · `@@index([role, deletedAt])` · `@@index([atasanId, deletedAt])` · `@@index([deletedAt, createdAt])` |
| `DeviceToken` | `@@index([pegawaiId])` |
| `DeadlineNotificationDelivery` | `@@index([status, leaseUntil])` |
| `PeriodeKinerja` | `@@index([year, deletedAt])` |
| `Tim` | `@@index([deletedAt, createdAt])` · `@@index([isActive, deletedAt])` · `@@index([indukTimId, deletedAt])` |
| `AnggotaTim` | `@@index([timId, pegawaiId, deletedAt])` · `@@index([pegawaiId, deletedAt])` · `@@index([timId, deletedAt])` · `@@index([isKetua, deletedAt])` |
| `IKU` | `@@index([periodeId, unitKerjaId, code, deletedAt])` · `@@index([periodeId, deletedAt])` · `@@index([timId, deletedAt])` · `@@index([unitKerjaId, deletedAt])` · `@@index([indukIkuId, deletedAt])` · `@@index([statusPenurunan, deletedAt])` |
| `RKKetua` | `@@index([ikuId, code, deletedAt])` · `@@index([ikuId, deletedAt])` · `@@index([timId, deletedAt])` · `@@index([status, deletedAt])` |
| `Proyek` | `@@index([rkKetuaId, code, deletedAt])` · `@@index([rkKetuaId, deletedAt])` · `@@index([status, deletedAt])` · `@@index([deletedAt, createdAt])` |
| `ProyekPIC` | `@@index([pegawaiId])` |
| `RKAnggota` | `@@index([proyekId, code, deletedAt])` · `@@index([proyekId, deletedAt])` · `@@index([status, deletedAt])` · `@@index([deletedAt, createdAt])` |
| `AnggotaRKAnggota` | `@@index([rkAnggotaId, pegawaiId, deletedAt])` · `@@index([pegawaiId, deletedAt])` · `@@index([rkAnggotaId, deletedAt])` |
| `Kegiatan` | `@@index([proyekId, code, deletedAt])` · `@@index([proyekId, deletedAt])` · `@@index([deletedAt, createdAt])` |
| `Aktivitas` | `@@index([rkAnggotaId, kegiatanId, code, deletedAt])` · `@@index([rkAnggotaId])` · `@@index([kegiatanId])` · `@@index([siklusId])` · `@@index([approvalStatus])` · `@@index([rentangNilai])` · `@@index([dinilaiById])` · `@@index([rkAnggotaId, deletedAt])` · `@@index([kegiatanId, deletedAt])` · `@@index([status, deletedAt])` · `@@index([approvalStatus, deletedAt])` · `@@index([deletedAt, updatedAt])` · `@@index([dueDate, deletedAt, status])` |
| `SiklusPenugasan` | `@@index([timId, jenis, startDate, deletedAt])` · `@@index([timId, status])` · `@@index([timId, deletedAt])` · `@@index([status, deletedAt])` |
| `KategoriPekerjaan` | `@@index([kode, deletedAt])` |
| `AktivitasLampiran` | `@@index([aktivitasId, status])` |
| `StagedUpload` | `@@index([pegawaiId, claimedAt])` · `@@index([claimedAt, createdAt])` |
| `Bahan` | `@@index([unitKerjaId, deletedAt])` · `@@index([tags], type: Gin)` |
| `ProyekBahan` | `@@index([bahanId])` |
| `KegiatanBahan` | `@@index([bahanId])` |
| `TimBahan` | `@@index([bahanId])` |
| `PenugasanTarget` | `@@index([sumberTimId, deletedAt])` · `@@index([targetTimId, deletedAt])` · `@@index([status, deletedAt])` |
| `KipappRawPayload` | `@@index([scope, processStatus])` · `@@index([externalKey])` · `@@index([payloadHash])` |
| `KipappImportBatch` | `@@index([scope, startedAt])` · `@@index([status])` |
| `ActivityLog` | `@@index([entityType, entityId])` · `@@index([actorId])` · `@@index([createdAt])` |
| `Notification` | `@@index([userId])` · `@@index([userId, isRead, createdAt])` |
| `LaporanBulanan` | `@@index([scope, timId, pegawaiId, tahun, bulan, deletedAt])` · `@@index([tahun, bulan, deletedAt])` · `@@index([timId, deletedAt])` · `@@index([pegawaiId, deletedAt])` |

Migration `20260718120000_soft_delete_partial_uniques` menjaga keunikan record aktif dengan `WHERE deleted_at IS NULL`. Jangan mengembalikan `@@unique([…, deletedAt])`: NULL distinct membiarkan duplikasi aktif. Migration `20260829150000_aktivitas_code_active_nulls_not_distinct` menangani kode aktivitas dengan nullable key melalui SQL NULLS NOT DISTINCT. Review SQL sebelum menyimpulkan constraint dari schema saja.

## Migrations

Urutan folder migration aktif; deskripsi singkat mengikuti nama migration, SQL adalah kontrak perubahan:

| Migration | Perubahan |
|---|---|
| [20260211095118_test](../prisma/migrations/20260211095118_test/migration.sql) | test |
| [20260211145213_rename_bobot_to_target_and_add_jenis_enum](../prisma/migrations/20260211145213_rename_bobot_to_target_and_add_jenis_enum/migration.sql) | rename bobot to target and add jenis enum |
| [20260315120000_legacy_domain_bridge](../prisma/migrations/20260315120000_legacy_domain_bridge/migration.sql) | legacy domain bridge |
| [20260522120000_kipapp_structural_integration](../prisma/migrations/20260522120000_kipapp_structural_integration/migration.sql) | kipapp structural integration |
| [20260530120000_penugasan_periodik_bukti_dukung](../prisma/migrations/20260530120000_penugasan_periodik_bukti_dukung/migration.sql) | penugasan periodik bukti dukung |
| [20260530180000_bahan_remove_jenis](../prisma/migrations/20260530180000_bahan_remove_jenis/migration.sql) | bahan remove jenis |
| [20260530213000_api_performance_indexes](../prisma/migrations/20260530213000_api_performance_indexes/migration.sql) | api performance indexes |
| [20260602120000_aktivitas_penilaian](../prisma/migrations/20260602120000_aktivitas_penilaian/migration.sql) | aktivitas penilaian |
| [20260606120000_aktivitas_auto_assessment](../prisma/migrations/20260606120000_aktivitas_auto_assessment/migration.sql) | aktivitas auto assessment |
| [20260606_add_laporan_bulanan](../prisma/migrations/20260606_add_laporan_bulanan/migration.sql) | add laporan bulanan |
| [20260607130000_multi_unit_cascade](../prisma/migrations/20260607130000_multi_unit_cascade/migration.sql) | multi unit cascade |
| [20260610120000_schema_drift_sync](../prisma/migrations/20260610120000_schema_drift_sync/migration.sql) | schema drift sync |
| [20260718120000_soft_delete_partial_uniques](../prisma/migrations/20260718120000_soft_delete_partial_uniques/migration.sql) | soft delete partial uniques |
| [20260719080000_add_device_tokens](../prisma/migrations/20260719080000_add_device_tokens/migration.sql) | add device tokens |
| [20260719090000_add_deadline_notification_deliveries](../prisma/migrations/20260719090000_add_deadline_notification_deliveries/migration.sql) | add deadline notification deliveries |
| [20260719130000_add_staged_uploads](../prisma/migrations/20260719130000_add_staged_uploads/migration.sql) | add staged uploads |
| [20260719160000_add_menara_sync](../prisma/migrations/20260719160000_add_menara_sync/migration.sql) | add menara sync |
| [20260829150000_aktivitas_code_active_nulls_not_distinct](../prisma/migrations/20260829150000_aktivitas_code_active_nulls_not_distinct/migration.sql) | aktivitas code active nulls not distinct |

```bash
pnpm db:migrate
pnpm db:generate
pnpm db:migrate:deploy
```

`db:migrate` hanya dev; deploy menjalankan migration ter-review terhadap target yang telah diverifikasi. Jangan reset atau db push ke database bersama/production.

## Seeding

`pnpm db:seed` menjalankan `prisma/seed.ts`; fixture demo di `prisma/seeds/demo-fixtures.ts`. Hanya database lokal terverifikasi. Integration dan browser Menara harus memakai `kinara_test`, bukan DB dev; siapkan lewat `pnpm test:setup` dan `.env.test.example`.

## Aturan akses data

Untuk model dengan deletedAt, query aktif wajib deletedAt:null dan delete domain mengisi timestamp. Role otoritatif ada di Pegawai.role, bukan model organisasi/member terpisah. Transaksi multi-langkah atomik pada repository/service, bukan route; network Menara/FCM di luar transaksi; invalidasi cache hanya setelah transaksi sukses. Pertahankan rollback membership, release siklus, crosswalk unit dan bulk delegation. Menara read-only dengan lease/fencing; KIPAPP staging/hash dan hasil PARTIAL dipertahankan.
