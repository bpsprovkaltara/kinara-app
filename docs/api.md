# API reference

All endpoints require a valid NextAuth session (JWT cookie). Unauthenticated requests return `401`. Base path: `/api/v1/`.

## Response envelope

```json
// Success — list
{ "success": true, "data": [...], "total": 100 }

// Success — single
{ "success": true, "data": { "id": "uuid", ... } }

// Error
{ "error": "Human-readable message", "code": "ERROR_CODE", "details": [...] }
```

| HTTP status | Meaning |
|---|---|
| 200 | OK (GET) |
| 201 | Created (POST) |
| 204 | No content (DELETE) |
| 400 | Validation error |
| 401 | Missing or invalid session |
| 403 | Insufficient role or ownership |
| 404 | Resource not found |
| 409 | Conflict (duplicate code within scope) |
| 500 | Internal server error |

---

## IKU (Indikator Kinerja Utama)

**Write access:** `PPK` only. **Read access:** `PPK`, `ADMIN_HR`, `ATASAN`.

### GET /api/v1/iku

| Param | Type | Description |
|---|---|---|
| `periodeId` | UUID | Filter by performance period |
| `timId` | UUID | Filter by team |
| `search` | string | Search on `name` and `code` |
| `page` | number | Page number, default 1 |
| `limit` | number | Items per page, default 20 |

```json
{
  "success": true,
  "data": [{
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "periodeId": "uuid",
    "timId": null,
    "code": "IKU-001",
    "name": "Peningkatan Kualitas Layanan Publik",
    "description": null,
    "target": "85.00",
    "sortOrder": 65535,
    "createdAt": "2026-02-11T09:51:18.000Z",
    "updatedAt": "2026-02-11T09:51:18.000Z",
    "deletedAt": null
  }],
  "total": 1
}
```

### POST /api/v1/iku

```json
{
  "periodeId": "uuid",
  "timId": null,
  "code": "IKU-002",
  "name": "Peningkatan Kompetensi ASN",
  "description": "Optional",
  "target": 90.00
}
```

Returns `201` with created IKU.

### GET /api/v1/iku/[id]

### PATCH /api/v1/iku/[id]

Accepts any subset of POST body fields. `periodeId` is immutable.

### DELETE /api/v1/iku/[id]

Soft-delete. Returns `204`.

---

## Tim (Teams)

**Write access:** `PPK`, `ADMIN_HR`. **Read:** scoped by role (see `GET /api/v1/tim/[id]`).

### GET /api/v1/tim

| Param | Type | Description |
|---|---|---|
| `search` | string | Filter by team name |

### POST /api/v1/tim

```json
{ "name": "Tim Layanan Digital", "description": "Optional" }
```

### GET /api/v1/tim/[id]

Same read scope as the list (`PPK`/`ADMIN_HR` all teams, `ATASAN` teams in their unit,
others only teams they are an active member of). Out of scope returns `404`. The same
scope applies to `GET /api/v1/tim/[id]/anggota` and `GET /api/v1/tim/[id]/bahan`.

### PATCH /api/v1/tim/[id]

### DELETE /api/v1/tim/[id]

### GET /api/v1/tim/[id]/anggota

List team members with `pegawai` details.

### POST /api/v1/tim/[id]/anggota

```json
{ "pegawaiId": "uuid", "isKetua": false }
```

### DELETE /api/v1/tim/[id]/anggota/[anggotaId]

Soft-deletes the `AnggotaTim` join record. `PATCH`/`DELETE` return `404` when
`anggotaId` does not belong to team `[id]`.

---

## Pegawai (Employees)

**Write access:** `PPK`, `ADMIN_HR`. **Read:** all roles.

### GET /api/v1/pegawai

| Param | Type | Description |
|---|---|---|
| `search` | string | Search on `namaLengkap`, `nip` |
| `unitKerjaId` | UUID | Filter by unit |
| `status` | StatusPegawai | `AKTIF` \| `CUTI` \| `PENSIUN` \| `PINDAH` \| `NON_AKTIF` |
| `page` | number | |
| `limit` | number | |

Response fields: `id`, `userId`, `unitKerjaId`, `nip`, `nipBps`, `namaLengkap`, `jabatan`, `jenisJabatan`, `golongan`, `eselon`, `atasanId`, `tanggalMasuk`, `status`, `email`, `nomorHp`, `foto`, `role`.

### POST /api/v1/pegawai

```json
{
  "userId": "uuid",
  "unitKerjaId": "uuid",
  "nip": "199001012020121001",
  "namaLengkap": "Budi Santoso",
  "jabatan": "Analis Kebijakan",
  "jenisJabatan": "FUNGSIONAL",
  "golongan": "III/c",
  "eselon": null,
  "tanggalMasuk": "2020-12-01",
  "email": "budi@example.com",
  "role": "PEGAWAI"
}
```

### GET /api/v1/pegawai/[id]

### PATCH /api/v1/pegawai/[id]

### DELETE /api/v1/pegawai/[id]

---

## RK Ketua (Rencana Kinerja Ketua)

**Write access:** Ketua Tim. **Read:** Anggota Tim.

### GET /api/v1/rk-ketua

| Param | Type | Description |
|---|---|---|
| `ikuId` | UUID | Filter by IKU |
| `timId` | UUID | Filter by team |

Response includes enriched `iku`, `tim`, and `_count.proyek` fields:

```json
{
  "success": true,
  "data": [{
    "id": "uuid",
    "ikuId": "uuid",
    "timId": "uuid",
    "code": "RKK-001",
    "name": "Pengembangan Layanan Digital",
    "status": "DRAFT",
    "sortOrder": 65535,
    "iku": { "code": "IKU-001", "name": "Peningkatan Kualitas Layanan" },
    "tim": { "name": "Tim Layanan Digital" },
    "_count": { "proyek": 2 }
  }],
  "total": 1
}
```

### POST /api/v1/rk-ketua

```json
{
  "ikuId": "uuid",
  "timId": "uuid",
  "code": "RKK-001",
  "name": "Pengembangan Layanan Digital",
  "description": null
}
```

### GET /api/v1/rk-ketua/[id]

### PATCH /api/v1/rk-ketua/[id]

`status` transitions: `DRAFT` → `DIAJUKAN` → `DISETUJUI` → `REVISI` → `FINAL`.

### DELETE /api/v1/rk-ketua/[id]

---

## Proyek (Projects)

**Write access:** Ketua Tim. **Read:** Anggota Tim.

### GET /api/v1/proyek

| Param | Type | Description |
|---|---|---|
| `rkKetuaId` | UUID | Filter by RK Ketua |
| `picId` | UUID | Filter by PIC pegawai |
| `search` | string | Search on `name`, `code` |

Response includes `rkKetua` (with `tim`), `pic`, and `_count.rkAnggota`.

### POST /api/v1/proyek

```json
{
  "rkKetuaId": "uuid",
  "picId": "uuid",
  "code": "PRY-001",
  "name": "Implementasi Sistem E-Layanan",
  "description": null,
  "startDate": "2026-01-01",
  "endDate": "2026-12-31"
}
```

### GET /api/v1/proyek/[id]

### PATCH /api/v1/proyek/[id]

`status` transitions: `DRAFT` → `BERJALAN` → `SELESAI` | `DIBATALKAN`.

### DELETE /api/v1/proyek/[id]

---

## RK Anggota (Rencana Kinerja Anggota)

**Write access:** Ketua Tim (all), Anggota Tim (own only).

### GET /api/v1/rk-anggota

| Param | Type | Description |
|---|---|---|
| `proyekId` | UUID | Filter by proyek |
| `pegawaiId` | UUID | Filter by pegawai |

### POST /api/v1/rk-anggota

```json
{
  "proyekId": "uuid",
  "pegawaiId": "uuid",
  "code": "RKA-001",
  "name": "Pengembangan Modul Frontend",
  "description": null
}
```

### GET /api/v1/rk-anggota/[id]

### PATCH /api/v1/rk-anggota/[id]

### DELETE /api/v1/rk-anggota/[id]

---

## Task Item

**Write access:** Ketua Tim (all members), Anggota Tim (own only).

Authorization traverses: `TaskItem → RKAnggota → Proyek → RKKetua → Tim → AnggotaTim`.

### GET /api/v1/task-item

| Param | Type | Description |
|---|---|---|
| `rkAnggotaId` | UUID | Filter by RK Anggota |
| `status` | StatusTaskItem | `TODO` \| `IN_PROGRESS` \| `DONE` \| `BLOCKED` |

### POST /api/v1/task-item

```json
{
  "rkAnggotaId": "uuid",
  "code": "TASK-001",
  "name": "Membuat wireframe halaman dashboard",
  "description": null,
  "startDate": "2026-03-01",
  "dueDate": "2026-03-15",
  "jenisTask": "DOKUMEN_ADMINISTRASI",
  "jumlahTarget": 1.00,
  "satuanTarget": "DOKUMEN"
}
```

### GET /api/v1/task-item/[id]

### PATCH /api/v1/task-item/[id]

Updatable: `name`, `description`, `status`, `startDate`, `dueDate`, `completedAt`, `jenisTask`, `jumlahTarget`, `satuanTarget`, `buktiFilePath`, `buktiUrl`.

### DELETE /api/v1/task-item/[id]

---

## Aktivitas

Aktivitas (M2 "Aktivitas ringan") dapat dicatat tanpa RK. Keadaan tautan (`statusTautan`) diturunkan, bukan kolom:

| `statusTautan` | Arti |
|---|---|
| `TERTAUT` | Terhubung ke RK Anggota aktif |
| `BELUM_TERTAUT` | `rkAnggotaId` null — dicatat saja; milik `pegawaiId` |
| `PERLU_TAUTAN_ULANG` | RK Anggota-nya sudah diarsipkan (soft delete) |

### POST /api/v1/aktivitas

- `rkAnggotaId` is optional. Without it the aktivitas is created as *belum tertaut* with an auto code `CTT-NNNN` (4 digits, per owner).
- `pegawaiId` is optional (the owner, default: caller). Naming another pegawai is PPK/ADMIN_HR only (`403` otherwise; `404` for an unknown or inactive target).
- `kegiatanId` / `siklusId` without `rkAnggotaId` returns `400`.

### GET /api/v1/aktivitas

| Param | Type | Description |
|---|---|---|
| `statusTautan` | comma list | `TERTAUT,BELUM_TERTAUT,PERLU_TAUTAN_ULANG`. Default: `TERTAUT,PERLU_TAUTAN_ULANG` (old clients never see unlinked rows) |

The DTO adds `statusTautan` and `pegawaiId`; `rkAnggota` is `null` for unlinked rows. Unlinked rows are visible to the owner, the ketua of the owner's active Tim, and PPK/ADMIN_HR, and are excluded from search, dashboard metrics, and laporan bulanan.

### GET /api/v1/aktivitas/[id]

Response adds `statusTautan`.

### PATCH /api/v1/aktivitas/[id]

`rkAnggotaId`, `pegawaiId`, and `siklusId` in the body are ignored (stripped, not rejected). `kegiatanId` is accepted only on an aktivitas with an active RK. The response adds `statusTautan`.

An unlinked aktivitas cannot reach `DONE` (DONE requires verification against an RK); finishing comes after linking (M3).

### Workflow endpoints

These return `400` when the aktivitas has no active RK: `POST /api/v1/aktivitas/[id]/submit-review`, `.../mark-reviewed`, `.../verify`, `.../approve-proposal`, `.../reject-proposal`, and `PATCH /api/v1/aktivitas/[id]` when setting `kegiatanId` or `status` `REVIEWED` / `REVISI`:
- `Aktivitas belum tertaut ke RK` (BELUM_TERTAUT)
- `RK diarsipkan — tautkan ulang aktivitas` (PERLU_TAUTAN_ULANG)

The auto-assess cron skips unlinked and archived-RK rows silently.

---

## Periode Kinerja

**Write access:** `PPK`. **Read:** all roles.

### GET /api/v1/periode

| Param | Type | Description |
|---|---|---|
| `year` | number | Filter by year |
| `status` | PeriodeStatus | `DRAFT` \| `AKTIF` \| `PENILAIAN` \| `SELESAI` \| `LOCKED` |
| `isActive` | boolean | Filter active periods |

### POST /api/v1/periode

```json
{
  "name": "Kinerja Tahunan 2026",
  "year": 2026,
  "jenis": "TAHUNAN",
  "startDate": "2026-01-01",
  "endDate": "2026-12-31"
}
```

### PATCH /api/v1/periode/[id]

---

## Unit Kerja

**Read:** all roles. **Write access:** `PPK`, `ADMIN_HR`.

### GET /api/v1/unit-kerja

Returns all active unit kerja records.

### POST /api/v1/unit-kerja

Creates a unit kerja. Other roles receive `403`.

---

## Rencana Kinerja overview

### GET /api/v1/rencana-kinerja

Aggregated overview of performance plans for the authenticated pegawai.

---

## Anggota Tim check

### GET /api/v1/anggota-tim/check-ketua

Check whether the authenticated pegawai is ketua of a specific team.

| Param | Type | Description |
|---|---|---|
| `timId` | UUID | Required |

```json
{ "success": true, "data": { "isKetua": true } }
```

---

## Organizations

**Write access:** `PPK`.

### GET /api/v1/organizations

List organizations the current user belongs to.

### POST /api/v1/organizations

```json
{ "name": "Dinas Komunikasi dan Informatika", "slug": "diskominfo" }
```

---

## Enum reference

| Enum | Values |
|---|---|
| `OrganizationRole` | `PPK`, `ADMIN_HR`, `ATASAN`, `PEGAWAI`, `AUDITOR` |
| `RKStatus` | `DRAFT`, `DIAJUKAN`, `DISETUJUI`, `REVISI`, `FINAL` |
| `StatusProyek` | `DRAFT`, `BERJALAN`, `SELESAI`, `DIBATALKAN` |
| `StatusTaskItem` | `TODO`, `IN_PROGRESS`, `DONE`, `BLOCKED` |
| `JenisTaskItem` | `LAPORAN`, `PRESENTASI`, `RAPAT_KOORDINASI`, `DOKUMEN_ADMINISTRASI`, `PENGAWASAN_LAPANGAN` |
| `SatuanTarget` | `DOKUMEN`, `KEGIATAN`, `LAPORAN`, `ORANG` |
| `JenisJabatan` | `JPT`, `ADMINISTRATOR`, `PENGAWAS`, `PELAKSANA`, `FUNGSIONAL` |
| `StatusPegawai` | `AKTIF`, `CUTI`, `PENSIUN`, `PINDAH`, `NON_AKTIF` |
| `PeriodeStatus` | `DRAFT`, `AKTIF`, `PENILAIAN`, `SELESAI`, `LOCKED` |
| `JenisPeriode` | `TAHUNAN`, `BULANAN` |
