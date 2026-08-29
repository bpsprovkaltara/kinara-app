# Plan 010: Dashboard metrics — paralelisasi round-trip + leaderboard SQL + COUNT(DISTINCT)

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- src/core/use-cases/dashboard/GetDashboardMetrics.ts src/infrastructure/database/repositories/PrismaDashboardRepository.ts src/core/repositories/IDashboardRepository.ts tests/unit/dashboard/`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW–MED (payload harus byte-identik — unit test existing adalah gerbang)
- **Depends on**: 001
- **Category**: perf
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

`GetDashboardMetrics` menjalankan 8+ query SEKUENSIAL yang saling independen
(langkah 3 ikus, 4 teams, 5 recent, 6 pegawai, 8 hrCounts, 9 unit raw —
`GetDashboardMetrics.ts:95,119,157,176,252,260`). Latensi per cache-miss =
SUM semua round-trip. Lebih berat: leaderboard (`findActivePegawaiWithMembership`)
fetch SELURUH pegawai aktif beserta seluruh memberships lalu agregasi di JS
dan slice top-5 (`PrismaDashboardRepository.ts:183-204`), dan
`involvedPegawai` mem-fetch satu row per anggota hanya untuk `.length`
(`:220-231`). Untuk scope PPK ini seluruh organisasi.

Cache 60s per-user (route metrics) menolong, tapi cold key dibayar tiap user.

## Current state

Struktur sekuensial `src/core/use-cases/dashboard/GetDashboardMetrics.ts`
(lihat baris): `findScopedProjects` (32) → `groupActivityStatusByRkAnggota`
(44) → `findScopedIkus` (95) → `findScopedTeams` (119) → `findRecentActivities`
(157) → `findActivePegawaiWithMembership` (176) → `groupActivity` (185) →
`getHrCounts` (252) → `getUnitRawMetrics` (260). Mapping JS murni di
tengahnya (49-77, 97-116, 121+).

`PrismaDashboardRepository.ts:183-204` (leaderboard fetch) dan `:216-231`
(getHrCounts — `involvedPegawai: involvedGroups.length` hasil groupBy
`by:['pegawaiId']`).

Test penjaga payload: `tests/unit/dashboard/get-dashboard-metrics.test.ts`
(hijau saat ini; TIDAK BOLEH diubah assertion-nya — ia adalah gerbang
byte-identik).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Unit gerbang | `pnpm test:unit -- tests/unit/dashboard/get-dashboard-metrics.test.ts` | pass SEBELUM dan SESUDAH |
| Unit semua | `pnpm test:unit` | pass |
| Type check / lint | `pnpm type-check` · `pnpm lint` | exit 0 |

## Scope

**In scope**:
- `src/core/use-cases/dashboard/GetDashboardMetrics.ts`
- `src/infrastructure/database/repositories/PrismaDashboardRepository.ts`
- `src/core/repositories/IDashboardRepository.ts` (signature bila perlu)
- `tests/unit/dashboard/` — hanya TAMBAH file baru bila perlu (mis. test
  paralelisasi tidak wajib); TIDAK mengubah test gerbang

**Out of scope**:
- Route `dashboard/metrics/route.ts` + cache key (jangan sentuh).
- Perubahan bentuk payload `DashboardMetrics` — BYTE-IDENTIK.
- Merubah kalimat UI/dashboard components.
- Menara/siklus loop (bukan plan ini).

## Git workflow

Branch `perf/010-dashboard-metrics`; commit `perf(dashboard): paralelkan query independen`, `perf(dashboard): involvedPegawai via COUNT DISTINCT`, `perf(dashboard): leaderboard top-5 via SQL` (bila Step 3 lolos). Tidak push.

## Steps

### Step 1: Paralelisasi Promise.all

Refactor `execute` menjadi 2 tahap:
1. Batch paralel independen: `Promise.all([findScopedIkus, findScopedTeams,
   findRecentActivities, findActivePegawaiWithMembership, getHrCounts,
   getUnitRawMetrics, findScopedProjects])`.
2. Setelah `findScopedProjects` resolve → `groupActivityStatusByRkAnggota`
   (satu-satunya dependen) + mapping JS seperti biasa (mapping urutan field
   dan nilai HARUS identik — jangan "rapikan" angka fallback seperti
   `proyekPercentage` 85 / `avgIkuProgress` 78 / `progress || 50`).
3. `getHrCounts` sudah `Promise.all` internal — biarkan.

Gerbang: unit test gerbang hijau TANPA perubahan.

**Verify**: `pnpm test:unit -- tests/unit/dashboard/get-dashboard-metrics.test.ts` → pass.

### Step 2: involvedPegawai = COUNT(DISTINCT)

Ganti groupBy+length dengan raw:

```ts
const [involved] = await this.prisma.$queryRaw<Array<{ count: bigint }>>`
  SELECT COUNT(DISTINCT pegawai_id) AS count FROM anggota_tim WHERE deleted_at IS NULL`;
```

konversi `Number(involved.count)`. (Nama kolom/tabel dari `schema.prisma`
`@map`: `anggota_tim.pegawai_id` — verifikasi.)

**Verify**: test gerbang hijau.

### Step 3: Leaderboard top-5 SQL (escape-hatch ketat)

Tujuan: repo method baru `findTopPegawaiLeaderboard(limit: number)` yang
mengembalikan HANYA 5 pegawai teratas + detail `me` pegawai viewer (lookup
terpisah by id). Syarat keberhasilan: reproduksi PERSIS ranking JS existing —
baca blok perhitungan JS di `GetDashboardMetrics.ts` (~baris 191-229):
metrik per pegawai (achievement, completedCount), sort (achievement desc,
completedCount desc — baca kode untuk tie-break pastinya), bentuk field.
Implementasi: `$queryRaw` join `pegawai → anggota_rk_anggota (deletedAt null)
→ rk_anggota → aktivitas (deletedAt null)` groupBy pegawai dengan count
kondisional status DONE dsb., ORDER BY yang setara, LIMIT.
Bila setelah 2 iterasi test gerbang masih beda nilai tie-break → KEMBALIKAN
ke path JS lama untuk leaderboard (Step 1-2 tetap jalan) dan catat di
laporan bahwa Step 3 ditunda — JANGAN ubah test agar cocok.

**Verify**: test gerbang hijau; payload leaderboard field-by-field sama.

## Test plan

- Test gerbang existing = satu-satunya assertion yang diperlukan (payload
  identik). Tidak menulis test baru kecuali mock repo di test itu kurang
  method baru — bila iya, perluas MOCK (bukan assertion) dengan data
  konsisten Step 3.

## Done criteria

- [ ] `pnpm test:unit` hijau penuh; test gerbang tanpa perubahan assertion
- [ ] `pnpm type-check` + `pnpm lint` exit 0
- [ ] `git diff src/core/use-cases/dashboard/GetDashboardMetrics.ts` menunjukkan
      Promise.all (bukan rantai await) untuk ≥5 query independen
- [ ] `plans/README.md` diperbarui (termasuk status Step 3: done / ditunda+alasan)

## STOP conditions

- Mock di test gerbang tidak cocok dengan signature baru dan perubahan mock
  mengubah makna test — STOP, laporkan.
- Step 3 dua kali gagal byte-identik — jalankan escape hatch (revert Step 3
  saja) dan lanjut laporan.

## Maintenance notes

- Bila plan 013 (AUDITOR branch) menambah cabang role di use case ini,
  paralelisasi harus dipertahankan.
- Cache key metrics route TIDAK berubah — tidak ada invalidasi berbeda.
- Reviewer: pastikan tidak ada query yang kini jalan dua kali karena
  refactor (cek `groupActivityStatusByRkAnggota` dipanggil sekali).
