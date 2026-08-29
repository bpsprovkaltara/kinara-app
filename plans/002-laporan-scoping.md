# Plan 002: Tutup IDOR list laporan-bulanan — clamp scope server-side

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- src/app/api/v1/laporan-bulanan/route.ts src/core/use-cases/laporan-bulanan/ListLaporanBulanan.ts src/core/repositories/ILaporanBulananRepository.ts src/infrastructure/database/repositories/PrismaLaporanBulananRepository.ts src/application/policies/team-membership.ts`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P1 (security)
- **Effort**: S–M
- **Risk**: LOW
- **Depends on**: none (lebih baik setelah 001 agar ada test baseline)
- **Category**: security
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

`GET /api/v1/laporan-bulanan` hanya membatasi non-admin ketika TIDAK ada filter.
Pegawai biasa yang mengirim `?timId=<uuid-tim-lain>` atau
`?pegawaiId=<uuid-orang-lain>` mendapatkan seluruh laporan itu (IDOR); ketua
tim mana pun tanpa filter melihat SEMUA laporan organisasi. Laporan bulanan
berisi snapshot kinerja individual — data HR paling sensitif di sistem.
Route detail (`[id]/route.ts:49-61`) sudah benar memakai
`evaluateLaporanBulananAccessPolicy`; hanya list yang bocor.

## Current state

`src/app/api/v1/laporan-bulanan/route.ts:60-77` (verbat):

```ts
const filters = { ...query.data };

// Batasi akses untuk non-admin: hanya laporan yang bisa diakses
if (!isAdminOrHR(session)) {
  // Jika tidak ada filter spesifik, kembalikan laporan milik pegawai atau tim mereka
  if (!filters.timId && !filters.pegawaiId) {
    // Dapatkan tim yang diketuai pegawai
    const timIds = await getKetuaTimIds(prisma, pegawaiId);

    // Non-admin tanpa filter: tampilkan semua laporan dari tim yang diketuai + laporan pribadi
    // Implementasi sederhana: filter ke pegawaiId saja untuk anggota biasa
    if (timIds.length === 0) {
      filters.pegawaiId = pegawaiId;
    }
    // Ketua tim: filter tidak dibatasi (mereka bisa lihat semua laporan tim mereka)
    // — biarkan filter kosong agar use case kembalikan semua yang relevan
  }
}
```

Dua lubang: (a) `filters.timId`/`filters.pegawaiId` eksplisit dari client
lolos tanpa validasi; (b) ketua tanpa filter → filter kosong → use case
mengembalikan semua.

Fakta pendukung:
- `src/core/use-cases/laporan-bulanan/ListLaporanBulanan.ts` — hanya
  meneruskan `filters` mentah ke `repo.findAll`/`repo.count`, tanpa scoping.
- `src/application/policies/team-membership.ts` — `getKetuaTimIds(prisma, pegawaiId)`
  (aktif, `deletedAt: null`), `getMemberTimIds`, dan `isKetuaOfPegawai(prisma, ketuaPegawaiId, targetPegawaiId)`
  sudah tersedia. Komentar `getMemberTimIds` menegaskan konvensi repo:
  "Dipakai route untuk memaksa scope keamanan dari server (cegah IDOR);
  pemanggil tidak boleh meng-override daftar ini lewat query param."
- `src/core/repositories/ILaporanBulananRepository.ts` — `LaporanBulananFilters`
  (baris ~26) berisi filter flat; `PrismaLaporanBulananRepository.findAll`
  (baris ~118) membangun `where` dari filter itu.

Aturan akses (AGENTS.md + policy detail): baca = admin semua; ketua: laporan
tim yang dipimpin; anggota: laporan milik sendiri. ATASAN tidak diberi akses
di policy detail saat ini (fail-closed) — JANGAN menambah akses ATASAN di sini.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Unit | `pnpm test:unit -- tests/unit/api/laporan-bulanan-list.test.ts` | pass |
| Integration | `pnpm test -- tests/integration/laporan-bulanan` | pass (butuh `kinara_test`) |
| Type check | `pnpm type-check` | exit 0 |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope**:
- `src/app/api/v1/laporan-bulanan/route.ts` (hanya handler GET)
- `src/core/repositories/ILaporanBulananRepository.ts` (tambah opsi filter)
- `src/infrastructure/database/repositories/PrismaLaporanBulananRepository.ts`
  (dukung opsi itu di `findAll` + `count`)
- `tests/unit/api/laporan-bulanan-list.test.ts` (buat)
- `tests/integration/laporan-bulanan/list-scoping.test.ts` (buat; bila sudah
  ada file integration laporan-bulanan, tambahkan suite di dalamnya)

**Out of scope**:
- Route POST/dan `[id]` (sudah benar), policy detail, UI.
- Mengubah semantic `scope` enum atau bentuk response `ok()`.
- Menambah ATASAN read (perlu keputusan terpisah — lihat plan README "rejected").

## Git workflow

Branch `fix/002-laporan-scoping`; commit `fix(laporan-bulanan): clamp filter non-admin server-side`. Tidak push tanpa instruksi.

## Steps

### Step 1: Perluas filter repository dengan OR-viewer

Di `ILaporanBulananRepository.ts` tambahkan pada `LaporanBulananFilters`:

```ts
/** Batasi ke laporan milik pegawai ini ATAU tim-tim berikut (OR). Dipakai
 *  route untuk clamp scope non-admin; client tidak boleh mengesetnya. */
viewerScoping?: { pegawaiId: string; timIds: string[] };
```

Di `PrismaLaporanBulananRepository`, saat membangun `where` (di `findAll` dan
`count` — pastikan KEDUANYA), bila `viewerScoping` ada:

```ts
where.pegawaiId = undefined; where.timId = undefined; // clamp menggantikan filter mentah
where.OR = [
  { pegawaiId: viewerScoping.pegawaiId },
  { timId: { in: viewerScoping.timIds } },
];
```

(Sesuaikan dengan struktur builder `where` yang ada — pertahankan filter
lain seperti `tahun`/`bulan`/`periodeKinerjaId` tetap bekerja DAN digabung
AND dengan `OR` di atas. `deletedAt: null` tetap wajib.)

**Verify**: `pnpm type-check` exit 0.

### Step 2: Clamp di route GET

Ganti blok `if (!isAdminOrHR(session))` (excerpt di atas) menjadi:

```ts
if (!isAdminOrHR(session)) {
  const ketuaTimIds = await getKetuaTimIds(prisma, pegawaiId);
  const ketuaSet = new Set(ketuaTimIds);

  if (filters.timId) {
    // Hanya ketua tim ybs yang boleh memfilter tim itu.
    if (!ketuaSet.has(filters.timId)) {
      throw new AppError('AUTHORIZATION_ERROR', 'Tidak berhak melihat laporan tim ini');
    }
  }
  if (filters.pegawaiId && filters.pegawaiId !== pegawaiId) {
    // Ketua boleh melihat laporan anggotanya; selain itu tolak.
    const allowed = await isKetuaOfPegawai(prisma, pegawaiId, filters.pegawaiId);
    if (!allowed) {
      throw new AppError('AUTHORIZATION_ERROR', 'Tidak berhak melihat laporan pegawai ini');
    }
  }
  if (!filters.timId && !filters.pegawaiId) {
    // Default non-admin: laporan milik sendiri + laporan tim yang diketuai.
    filters.viewerScoping = { pegawaiId, timIds: ketuaTimIds };
  }
}
```

Pertahankan urutan Route V2: auth → Zod → policy/clamp → use case → `ok()`.
`AppError` sudah diimpor di file ini (baris 30).

**Verify**: `pnpm type-check` exit 0.

### Step 3: Test

Unit `tests/unit/api/laporan-bulanan-list.test.ts` — mock `auth`,
`getKetuaTimIds`, `isKetuaOfPegawai`, use case/repository via mock modul
composition (`vi.mock('@/application/composition/laporan-bulanan')`).
Kasus:
1. Non-admin `?pegawaiId=lain` (bukan anggota timnya) → 403 `AUTHORIZATION_ERROR`.
2. Non-admin `?timId=lain` → 403.
3. Ketua `?timId=tim-yang-dipimpin` → 200, use case menerima `timId` tsb.
4. Non-admin tanpa filter → 200, use case menerima `viewerScoping` berisi
   `pegawaiId` aktor + `timIds` ketua.
5. Admin tanpa filter → 200 tanpa `viewerScoping`.
6. Ketua `?pegawaiId=anggotanya` (isKetuaOfPegawai true) → 200.

Integration `tests/integration/laporan-bulanan/list-scoping.test.ts` (DB
`kinara_test`, helper `createTestHierarchy`): buat 2 tim + 2 pegawai + laporan
per pegawai; assert pegawai A TIDAK melihat laporan pegawai B baik via default,
`?pegawaiId`, maupun `?timId`; ketua melihat laporan anggotanya; admin melihat
semua. Follow pola `tests/api/laporan-bulanan.test.ts`.

**Verify**: kedua command test hijau.

## Test plan

Tersebar di Step 3 (positive + negative path per peran). Verifikasi akhir
`pnpm test -- tests/integration/laporan-bulanan` hijau.

## Done criteria

- [ ] Semua command di Step 3 hijau; `pnpm type-check` + `pnpm lint` exit 0
- [ ] `rg -n "biarkan filter kosong" src/` → kosong
- [ ] Tidak ada file luar scope berubah
- [ ] `plans/README.md` diperbarui

## STOP conditions

- `LaporanBulananFilters` ternyata sudah punya mekanisme scope setara —
  laporkan dan gunakan yang ada alih-alih menambah `viewerScoping`.
- `findAll`/`count` membangun `where` dengan cara yang membuat OR-merge
  tidak bisa diterapkan tanpa merestrukturisasi builder besar — STOP, laporkan.
- Test integrasi menemukan laporan ATASAN/unit lain yang tetap terlihat
  setelah clamp — berarti ada jalur query lain yang bocor; laporkan.

## Maintenance notes

- Keputusan akses ATASAN unit (doc-drift SECURITY-08 di policy detail)
  sengaja DITUNDA — bila nanti ATASAN diberi akses, clamp di route list harus
  mengikutinya (tambahkan timIds unit via `unit-scope-policy.ts`).
- Reviewer: pastikan `count` mendapat filter yang SAMA dengan `findAll`
  (total pagination harus konsisten dengan scope).
