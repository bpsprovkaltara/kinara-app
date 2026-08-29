# Plan 005: Policy traversal menghormati soft delete (deletedAt: null di rantai hierarki)

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- src/application/policies/`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P1 (security)
- **Effort**: S–M
- **Risk**: LOW (policy jadi lebih ketat; parent ter-delete → 404, perilaku benar)
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

Invariant repo: "setiap query aktif memfilter `deletedAt: null`". Policy
otorisasi melanggarnya — traversal hierarki memakai `findUnique` tanpa filter
soft delete pada node rkAnggota/proyek/rkKetua/tim/siklus. Akibatnya anggota
atau ketua tim yang sudah di-soft-delete MASIH mendapat akses CRUD ke
aktivitas/target/siklus di bawahnya — unit organisasi "pensiun" tetap hidup
secara otorisasi.

## Current state

Pola pelanggaran (semua diverifikasi di `1b0bc67`):

1. `src/application/policies/access-aktivitas-policy.ts:81-86` —

```ts
const aktivitas = await prisma.aktivitas.findUnique({
  where: { id: aktivitasId },
  select: { rkAnggota: { select: rkAnggotaAccessSelect } },
});
```

`rkAnggotaAccessSelect` (baris 18-40) hanya memfilter `deletedAt: null` pada
array `anggota` — TIDAK pada node `rkAnggota`, `proyek`, `rkKetua`, `tim`.
`evaluateCreateAktivitasAccess` (baris 189-192) sama polanya.

2. `src/application/policies/access-kegiatan-policy.ts:34-50` dan
   `access-proyek-policy.ts:34-46,79-95` — `findUnique` proyek/rkKetua/tim
   tanpa `deletedAt`.
3. `src/application/policies/access-siklus-policy.ts:25-28` — siklus tanpa `deletedAt: null`.
4. `src/application/policies/team-membership.ts:38-54` (`getTimIdFromRKAnggota`)
   dan `:56-76` (`getTimIdFromAktivitas`) — `findUnique` rantai
   rkAnggota→proyek→rkKetua→tim tanpa satu pun `deletedAt`.

Catatan: perbandingan — `evaluateAktivitasQuickStatusAccess` (file 1, baris
111-127) SUDAH benar (`findFirst({ where: { id, deletedAt: null, ... }})`).
Ikuti pola itu.

Batasan Prisma yang penting: `where` TIDAK bisa ditaruh di dalam `select`
relasi to-one. Filter harus lewat `where` pada query induk dengan rantai
relasi bersarang:

```ts
prisma.aktivitas.findFirst({
  where: {
    id: aktivitasId,
    deletedAt: null,
    rkAnggota: { deletedAt: null, proyek: { deletedAt: null, rkKetua: { deletedAt: null, tim: { deletedAt: null } } } },
  },
  select: { rkAnggota: { select: rkAnggotaAccessSelect } },
});
```

(relasi to-one bersarang di `where` diperbolehkan Prisma 6; bila `rkAnggotaId`
nullable, node null chain berarti tidak match — itulah maksudnya.)

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Unit | `pnpm test:unit -- tests/unit/application/policies/` | pass |
| Integration terarah | `pnpm test -- tests/api/tim tests/api/proyek` | pass |
| Type check / lint | `pnpm type-check` · `pnpm lint` | exit 0 |

## Scope

**In scope**:
- `src/application/policies/access-aktivitas-policy.ts`
- `src/application/policies/access-kegiatan-policy.ts`
- `src/application/policies/access-proyek-policy.ts`
- `src/application/policies/access-siklus-policy.ts`
- `src/application/policies/team-membership.ts`
- Test policy terkait di `tests/unit/application/policies/` (tambah kasus,
  jangan restrukturisasi file)

**Out of scope**:
- `access-laporan-bulanan-policy.ts` dan `access-tim-bahan-policy.ts` (tidak
  terbukti melanggar; JANGAN sentuh — tapi Step 4 memverifikasi).
- Repository, use case, route.
- `unit-scope-policy.ts` (pure session — tidak query DB).

## Git workflow

Branch `fix/005-policy-soft-delete`; commit `fix(policies): filter deletedAt pada traversal hierarki`. Tidak push.

## Steps

### Step 1: access-aktivitas-policy

Ubah dua lokasi:
- `evaluateAktivitasAccessPolicy`: `aktivitas.findUnique` → `findFirst` dengan
  `where` rantai penuh (contoh di "Current state"), `select` tetap.
- `evaluateCreateAktivitasAccess`: `rKAnggota.findUnique` → `findFirst` dengan
  `where: { id: rkAnggotaId, deletedAt: null, proyek: { deletedAt: null, rkKetua: { deletedAt: null, tim: { deletedAt: null } } } }`.

### Step 2: kegiatan, proyek, siklus

Di tiap file, konversi setiap `findUnique` traversal menjadi `findFirst`
dengan rantai `deletedAt: null` pada SEMUA node relasi yang dilalui (baca
tiap fungsi: rantai kegiatan→proyek→rkKetua→tim, proyek→rkKetua→tim,
siklus→tim). `AccessDecision` dan bentuk select TIDAK berubah.

### Step 3: team-membership

`getTimIdFromRKAnggota` dan `getTimIdFromAktivitas`: `findUnique` →
`findFirst` + rantai `deletedAt: null`. Return `null` bila chain ter-deleted
(sudah otomatis — findFirst tidak match).

### Step 4: Verifikasi menyeluruh + test

- `rg -n "findUnique" src/application/policies/` → tiap sisa `findUnique`
  harus punya alasan (mis. lookup `pegawai.role` by id — pegawai TIDAK
  ber-relasi hierarki; biarkan bila bukan traversal hierarki). Bila ada
  traversal yang tersisa tanpa filter — perbaiki juga dan catat di laporan.
- Tambah kasus test di file policy terkait: mock prisma `findFirst` yang
  mengembalikan `null` (simulasi parent ter-soft-delete) → `allowed: false`
  dengan reason "not found"; dan kasus sehat tetap `allowed` (pastikan mock
  diubah dari `findUnique` ke `findFirst` sesuai perubahan).

**Verify**: `pnpm test:unit -- tests/unit/application/policies/` hijau;
`pnpm test -- tests/api/tim tests/api/proyek` hijau.

## Test plan

Kasus baru per policy: (a) resource ada tapi parent chain ter-soft-delete →
denied/not-found; (b) happy path tidak berubah. Integration tests existing
(tim/proyek) menjaga tidak adanya regresi false-deny pada data sehat.

## Done criteria

- [ ] Semua verifikasi hijau; `pnpm type-check` + `pnpm lint` exit 0
- [ ] `rg -n "findUnique" src/application/policies/` hanya menyisakan lookup
      non-hierarki (pegawai role) — sisanya `findFirst` + rantai `deletedAt`
- [ ] Tidak ada file luar scope berubah
- [ ] `plans/README.md` diperbarui

## STOP conditions

- Perubahan menyebabkan test integrasi sehat gagal massal (false-deny) —
  kemungkinan ada relasi nullable yang salah diasumsikan non-null; laporkan
  test mana dan rantai relasinya, jangan melonggarkan filter.
- Struktur select di policy memakai fitur Prisma yang tidak kompatibel dengan
  `where` bersarang — laporkan lokasi persisnya.

## Maintenance notes

- Setelah plan ini, KONVENSI policy: selalu `findFirst` + rantai `deletedAt: null`.
  Policy baru (mis. plan 003) wajib mengikuti.
- Plan 013 (AUDITOR) menambah cabang role di `role-policy.ts` — tidak bentrok.
- Reviewer: pastikan tidak ada policy yang justru melunak (menambah allow)
  sebagai efek samping.
