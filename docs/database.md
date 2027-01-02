# Database

## Overview

Kinara uses PostgreSQL 16 and Prisma. The authoritative models, constraints and enum definitions are in [schema.prisma](../prisma/schema.prisma); applied SQL is in [prisma/migrations](../prisma/migrations/). Run `bun run db:generate` after a schema change. Review the actual migration SQL for database constraints that Prisma cannot represent.

## Entity relationship diagram

The principal planning relationships are shown below; the schema is authoritative for optionality, deletion behavior, keys and the remaining relations.

```mermaid
erDiagram
  PeriodeKinerja ||--o{ IKU : contains
  IKU ||--o{ RKKetua : contains
  Tim ||--o{ RKKetua : owns
  RKKetua ||--o{ Proyek : contains
  Proyek ||--o{ RKAnggota : contains
  Proyek ||--o{ Kegiatan : contains
  RKAnggota o|--o{ Aktivitas : groups
  Kegiatan o|--o{ Aktivitas : groups
  Tim ||--o{ AnggotaTim : contains
  Pegawai ||--o{ AnggotaTim : joins
```

## Tables

All model primary keys and detailed `@map`, uniqueness and relation definitions are in the schema. Main model groups are:

| Models | Purpose |
|---|---|
| `User`, `Account`, `Session` | Authentication accounts and sessions. |
| `Wilayah`, `UnitKerja`, `Jabatan`, `Pegawai` | Organizational reference data and employees. |
| `PeriodeKinerja`, `Tim`, `AnggotaTim`, `IKU` | Performance periods, teams and indicators. |
| `RKKetua`, `Proyek`, `ProyekPIC`, `RKAnggota`, `AnggotaRKAnggota`, `Kegiatan`, `Aktivitas` | Work plans, projects, membership and activities. |
| `SiklusPenugasan`, `KategoriPekerjaan`, `PenugasanTarget` | Assignment cycles, categories and targets. |
| `AktivitasLampiran`, `StagedUpload`, `Bahan`, `ProyekBahan`, `KegiatanBahan`, `TimBahan` | Evidence, staged uploads and linked materials. |
| `MenaraSyncState`, `KipappRawPayload`, `KipappImportBatch` | Integration state and imported source payloads. |
| `SkpPegawai`, `RkSkp`, `IkiSkp` | Each employee's own KIPAPP SKP per quarter, with its RK and IKI, written only by Sinkron SKP ([ADR 0015](decisions/0015-sinkron-skp-milik-sendiri.md)). `RkSkp.rkAnggotaId` is the pairing confirmed by the employee. |
| `AktivitasRkSkp`, `AktivitasIsianKirim`, `KipappPelaksanaanReceipt` | Kirim: the RK SKP chosen per quarter, each employee's ready mark and entries, and one active receipt per activity, employee and quarter ([ADR 0016](decisions/0016-kirim-pelaksanaan-tanpa-ketua.md)). |
| `DeviceToken`, `DeadlineNotificationDelivery`, `Notification` | Push devices and notification delivery. |
| `WhatsappMessage` | WhatsApp outbox through new-reminder, written in the transaction of the event ([ADR 0014](decisions/0014-notifikasi-whatsapp-lewat-new-reminder.md)). |
| `ActivityLog`, `LaporanBulanan` | Audit activity and monthly reporting. |

## Enums

See `prisma/schema.prisma` for the current enum values. They include `OrganizationRole`, `StatusPegawai`, `PeriodeStatus`, `RKStatus`, `StatusProyek`, `StatusAktivitas`, `ApprovalStatus`, `MenaraSyncStatus` and notification, assignment and reporting statuses.

## Indexing strategy

Schema `@@index` and `@unique` entries document ordinary indexes. The migration `20260718120000_soft_delete_partial_uniques` defines partial unique indexes for active rows; PostgreSQL treats NULL values as distinct, so `@@unique([... , deletedAt])` cannot enforce active-row uniqueness. `SkpPegawai`, `RkSkp` and `IkiSkp` use plain `@@unique` keys without `deletedAt`, because Sinkron SKP restores an archived row instead of adding a second one. Review migration SQL as well as the schema before changing indexes.

## Migrations

For a verified local development database, create a migration with `bun run db:migrate` and regenerate the client with `bun run db:generate`. For deployment, the container entrypoint `scripts/docker-entrypoint.sh` applies `prisma migrate deploy`; review the target and backup/rollback plan first. Never reset, push or mutate an unverified database.

Migration directories in chronological order:

- `20260211095118_test`
- `20260211145213_rename_bobot_to_target_and_add_jenis_enum`
- `20260315120000_legacy_domain_bridge`
- `20260522120000_kipapp_structural_integration`
- `20260530120000_penugasan_periodik_bukti_dukung`
- `20260530180000_bahan_remove_jenis`
- `20260530213000_api_performance_indexes`
- `20260602120000_aktivitas_penilaian`
- `20260606120000_aktivitas_auto_assessment`
- `20260606_add_laporan_bulanan`
- `20260607130000_multi_unit_cascade`
- `20260610120000_schema_drift_sync`
- `20260718120000_soft_delete_partial_uniques`
- `20260719080000_add_device_tokens`
- `20260719090000_add_deadline_notification_deliveries`
- `20260719130000_add_staged_uploads`
- `20260719160000_add_menara_sync`
- `20261008120000_kipapp_m1_ingest`
- `20261011120000_aktivitas_ringan_m2`
- `20261030120000_bahan_created_by_pegawai`
- `20261228090000_add_whatsapp_messages`
- `20261229120000_menara_sync_conflicts`
- `20270101090000_google_drive_satu_akun_satu_pegawai`
- `20270101120000_skp_pegawai`
- `20270102120000_kirim_pelaksanaan_mandiri`

## Seeding

`bun run db:seed` invokes the guarded development seed. It rejects production and database names outside `kinara`, `*_dev` or `*_test`; see [testing](testing.md#test-accounts) for synthetic accounts and seed guard details. Verify the target before running any seed.

## Data access rules

Use the Prisma singleton in `src/infrastructure/database/prisma/client.ts` through repository interfaces/adapters. Queries for active records with a `deletedAt` field filter `deletedAt: null`; domain deletion sets the timestamp where the model uses soft delete. Preserve scoped authorization, pagination and transaction boundaries. Do not hold a database transaction open during Menara, FCM or new-reminder network calls. See [architecture](architecture.md) and `AGENTS.md` for integration and security invariants.
