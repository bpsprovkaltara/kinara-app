# Database

PostgreSQL 16. Schema source: `prisma/schema.prisma`. Run `pnpm run db:generate` after every schema change.

---

## ERD

```mermaid
erDiagram
    users {
        uuid id PK
        string email UK
        string password
        string name
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    unit_kerja {
        uuid id PK
        string name
        string code
        uuid kepala_id FK
        float sort_order
        timestamptz deleted_at
    }
    pegawai {
        uuid id PK
        uuid user_id FK
        uuid unit_kerja_id FK
        string nip UK
        string nip_bps UK
        string nama_lengkap
        string jabatan
        enum jenis_jabatan
        string golongan
        uuid atasan_id FK
        date tanggal_masuk
        enum status
        enum role
        timestamptz deleted_at
    }
    periode_kinerja {
        uuid id PK
        string name
        int year
        enum jenis
        date start_date
        date end_date
        enum status
        boolean is_active
        timestamptz deleted_at
    }
    tim {
        uuid id PK
        string name
        boolean is_active
        timestamptz deleted_at
    }
    anggota_tim {
        uuid id PK
        uuid tim_id FK
        uuid pegawai_id FK
        boolean is_ketua
        timestamptz deleted_at
    }
    iku {
        uuid id PK
        uuid periode_id FK
        uuid tim_id FK
        string code
        varchar500 name
        decimal_5_2 target
        float sort_order
        timestamptz deleted_at
    }
    rk_ketua {
        uuid id PK
        uuid iku_id FK
        uuid tim_id FK
        string code
        varchar500 name
        enum status
        float sort_order
        timestamptz deleted_at
    }
    proyek {
        uuid id PK
        uuid rk_ketua_id FK
        uuid pic_id FK
        string code
        varchar500 name
        enum status
        date start_date
        date end_date
        float sort_order
        timestamptz deleted_at
    }
    anggota_proyek {
        uuid id PK
        uuid proyek_id FK
        uuid pegawai_id FK
        string role
        timestamptz deleted_at
    }
    rk_anggota {
        uuid id PK
        uuid proyek_id FK
        uuid pegawai_id FK
        string code
        varchar500 name
        enum status
        float sort_order
        timestamptz deleted_at
    }
    task_items {
        uuid id PK
        uuid rk_anggota_id FK
        string code
        varchar500 name
        enum status
        date start_date
        date due_date
        timestamptz completed_at
        enum jenis_task
        decimal_10_2 jumlah_target
        enum satuan_target
        varchar500 bukti_file_path
        varchar2000 bukti_url
        float sort_order
        timestamptz deleted_at
    }
    activity_logs {
        uuid id PK
        uuid actor_id FK
        string entity_type
        uuid entity_id
        string verb
        string field
        string old_value
        string new_value
        jsonb metadata
        float epoch
        timestamptz created_at
    }

    users ||--o| pegawai : "user_id"
    unit_kerja ||--o{ pegawai : "unit_kerja_id"
    pegawai ||--o{ pegawai : "atasan_id"
    tim ||--o{ anggota_tim : "tim_id"
    pegawai ||--o{ anggota_tim : "pegawai_id"
    periode_kinerja ||--o{ iku : "periode_id"
    tim ||--o{ iku : "tim_id (optional)"
    iku ||--o{ rk_ketua : "iku_id"
    tim ||--o{ rk_ketua : "tim_id"
    rk_ketua ||--o{ proyek : "rk_ketua_id"
    pegawai ||--o{ proyek : "pic_id"
    proyek ||--o{ anggota_proyek : "proyek_id"
    pegawai ||--o{ anggota_proyek : "pegawai_id"
    proyek ||--o{ rk_anggota : "proyek_id"
    pegawai ||--o{ rk_anggota : "pegawai_id"
    rk_anggota ||--o{ task_items : "rk_anggota_id"
    users ||--o{ activity_logs : "actor_id"
```

---

## Table descriptions

### `users`

NextAuth user accounts. One-to-one with `pegawai`.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | `uuid_generate_v4()` via Prisma |
| `email` | varchar UK | Login identifier |
| `password` | varchar | bcryptjs hash (never plain text) |
| `is_active` | boolean | `false` blocks login even with valid credentials |
| `deleted_at` | timestamptz | Soft delete — also checked in auth |

### `unit_kerja`

Organizational units. Currently flat list; `kepala_id` points to a `users` record (unit head).

| Column | Notes |
|---|---|
| `code` | Unique within `(code, deleted_at)` |
| `sort_order` | Fractional index, default 65535 |
| `slug` | Optional URL-friendly identifier (unique) |
| `timezone` | Default `'Asia/Jakarta'` |

### `pegawai`

Employee profiles. Extended user data for ASN-specific fields.

| Column | Notes |
|---|---|
| `nip` | 18-digit NIP, globally unique |
| `nip_bps` | Optional BPS NIP, unique when set |
| `jenis_jabatan` | `JPT` / `ADMINISTRATOR` / `PENGAWAS` / `PELAKSANA` / `FUNGSIONAL` |
| `atasan_id` | Self-referential supervisor chain (`pegawai → pegawai`) |
| `role` | `OrganizationRole` — drives API authorization |
| `tanggal_masuk` | Date only (`@db.Date`) |

### `periode_kinerja`

Performance evaluation periods. Year must be unique within non-deleted rows.

| Column | Notes |
|---|---|
| `year` | Unique within `(year, deleted_at)` |
| `jenis` | `TAHUNAN` or `BULANAN` |
| `status` | `DRAFT` → `AKTIF` → `PENILAIAN` → `SELESAI` → `LOCKED` |
| `is_active` | Application-level flag — only one period should be active at a time |

### `anggota_tim`

Many-to-many join for `tim ↔ pegawai`. The `is_ketua` flag drives the authorization hierarchy traversal — ketua can read/write all members' records under that team.

Unique constraint: `(tim_id, pegawai_id, deleted_at)`.

### `iku`

Indikator Kinerja Utama — organizational KPIs linked to a performance period.

| Column | Notes |
|---|---|
| `target` | `Decimal(5,2)` — percentage, e.g. `85.00` |
| `tim_id` | Nullable — IKU can be team-scoped or organization-wide |
| `code` | Unique within `(periode_id, code, deleted_at)` |
| `name` | `varchar(500)` — long names common in government planning |

### `rk_ketua`

Team leader performance plans. Each RKKetua links one IKU to one Tim.

| Column | Notes |
|---|---|
| `status` | `RKStatus` — `DRAFT` → `DIAJUKAN` → `DISETUJUI` → `REVISI` → `FINAL` |
| `code` | Unique within `(iku_id, code, deleted_at)` |

### `proyek`

Projects that implement an RK Ketua plan.

| Column | Notes |
|---|---|
| `pic_id` | FK to `pegawai` — single accountable person |
| `start_date`, `end_date` | `@db.Date` — date only, no time |
| `status` | `DRAFT` → `BERJALAN` → `SELESAI` / `DIBATALKAN` |

### `rk_anggota`

Individual member performance plans. One record per pegawai per proyek.

### `task_items`

Leaf nodes. Directly under `rk_anggota`.

| Column | Notes |
|---|---|
| `status` | `TODO` → `IN_PROGRESS` → `DONE` / `BLOCKED` |
| `jenis_task` | `LAPORAN` / `PRESENTASI` / `RAPAT_KOORDINASI` / `DOKUMEN_ADMINISTRASI` / `PENGAWASAN_LAPANGAN` |
| `jumlah_target` | `Decimal(10,2)` — numeric target value |
| `satuan_target` | `DOKUMEN` / `KEGIATAN` / `LAPORAN` / `ORANG` |
| `bukti_file_path` | Local path `varchar(500)` — uploaded evidence |
| `bukti_url` | External URL `varchar(2000)` |
| `completed_at` | Set when transitioning to `DONE` |

### `aktivitas` (M2 — aktivitas ringan)

Migration `20261011120000_aktivitas_ringan_m2`. Supersedes the `task_items` description above for the `aktivitas` table.

| Column / constraint | Notes |
|---|---|
| `rk_anggota_id` | Nullable; FK `ON DELETE RESTRICT` (was cascade). Null = belum tertaut |
| `pegawai_id` | Owner column (FK to `pegawai`, `ON DELETE RESTRICT`); set for unlinked rows (null on pre-M2 linked rows; no data migration) |
| `aktivitas_owner_required_chk` | `rk_anggota_id IS NOT NULL OR pegawai_id IS NOT NULL` |
| `aktivitas_unlinked_no_kegiatan_chk` | Unlinked rows must have `kegiatan_id IS NULL` |
| `aktivitas_unlinked_no_siklus_chk` | Unlinked rows must have `siklus_id IS NULL` |
| `aktivitas_pegawai_code_unlinked_active_key` | Partial unique `(pegawai_id, code) WHERE rk_anggota_id IS NULL AND deleted_at IS NULL` (`CTT-NNNN` codes) |

### `activity_logs`

Append-only audit trail. Field-level change tracking with string serialization.

| Column | Notes |
|---|---|
| `entity_type` | Model name, e.g. `TaskItem` |
| `entity_id` | UUID of changed record |
| `verb` | `created` / `updated` / `deleted` |
| `field` | Nullable — specific field if a single field changed |
| `old_value`, `new_value` | String-serialized before/after |
| `epoch` | Float unix timestamp for sub-second ordering |
| `metadata` | `jsonb`, default `{}` |

---

## Indexing strategy

### Explicit indexes

| Table | Index columns | Purpose |
|---|---|---|
| `activity_logs` | `(entity_type, entity_id)` | Audit lookup by entity |
| `activity_logs` | `(actor_id)` | Activity by user |
| `activity_logs` | `(created_at)` | Time-range queries |

### Implicit indexes from unique constraints

| Table | Unique constraint columns |
|---|---|
| `users` | `email` |
| `pegawai` | `user_id`, `nip`, `nip_bps` |
| `unit_kerja` | `(code, deleted_at)`, `slug` |
| `periode_kinerja` | `(year, deleted_at)` |
| `iku` | `(periode_id, code, deleted_at)` |
| `rk_ketua` | `(iku_id, code, deleted_at)` |
| `proyek` | `(rk_ketua_id, code, deleted_at)` |
| `rk_anggota` | `(proyek_id, code, deleted_at)` |
| `task_items` | `(rk_anggota_id, code, deleted_at)` |
| `anggota_tim` | `(tim_id, pegawai_id, deleted_at)` |
| `anggota_proyek` | `(proyek_id, pegawai_id, deleted_at)` |

### Recommended indexes (not yet added)

> [!todo] Need input from team: Add when query volume justifies the write overhead.

| Table | Columns | Justification |
|---|---|---|
| `task_items` | `(rk_anggota_id, status, deleted_at)` | Most list queries filter on both |
| `rk_anggota` | `(proyek_id, pegawai_id, deleted_at)` | Authorization traversal hot path |
| `pegawai` | `(unit_kerja_id, deleted_at)` | Employee list by unit |
| `iku` | `(periode_id, deleted_at)` | IKU list by period |
| `proyek` | `(rk_ketua_id, deleted_at)` | Cascade load |

---

## Soft delete pattern

All domain tables have `deleted_at timestamptz NULL`. Hard deletes are never used.

Every Prisma repository `findMany` / `findUnique` applies `where: { deletedAt: null }`.

Unique constraints scope to `deleted_at` so a natural key can be reused after soft-delete:

```prisma
@@unique([periodeId, code, deletedAt])
```

---

## Migrations

```bash
pnpm run db:migrate        # Create + apply migration (interactive, dev)
pnpm run db:generate       # Regenerate Prisma client
pnpm run db:push           # Push schema without migration file (dev only, never production)
```

For production: `prisma migrate deploy` — non-interactive, fails on schema drift. The container entrypoint (`scripts/docker-entrypoint.sh`) runs it on every start.

Migration history in `prisma/migrations/`:

| Migration | Change |
|---|---|
| `20260211095118_test` | Initial schema |
| `20260211145213_rename_bobot_to_target_and_add_jenis_enum` | Renamed `bobot` → `target` on IKU; added `JenisTaskItem` and `SatuanTarget` enums |
