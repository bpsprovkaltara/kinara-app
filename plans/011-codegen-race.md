# Plan 011: generateNextCode race-safe — code-gen + insert dalam transaksi, retry P2002

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- src/infrastructure/database/repositories/`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW (perbaikan aditif; index partial-unique tetap penjaga terakhir)
- **Depends on**: 001
- **Category**: bug (concurrency)
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

`generateNextCode` = SELECT MAX(code)+1 DI LUAR transaksi, lalu insert
terjadi setelahnya. Dua create bersamaan untuk parent sama (double-submit,
dua ketua/anggota create serentak, bulk import) menghasilkan kode sama →
partial unique index aktif menolak → pecah sebagai P2002 → 500 generik
("Failed") ke user. Tidak ada korupsi (index menahan), tapi reliabilitas
create inti bolong. Enam repository memakai pola yang sama.

## Current state

Exemplar `src/infrastructure/database/repositories/PrismaAktivitasRepository.ts:398-422`:

```ts
async generateNextCode(rkAnggotaId: string, kegiatanId?: string | null): Promise<string> {
  const prefix = 'AKT';
  const [row] = kegiatanId
    ? await this.prisma.$queryRaw<...>`
        SELECT MAX((substring(code FROM '^AKT-([0-9]+)$'))::int) AS max_number
        FROM aktivitas
        WHERE rk_anggota_id = ${rkAnggotaId} AND kegiatan_id = ${kegiatanId}
          AND deleted_at IS NULL AND code ~ '^AKT-[0-9]+$'`
    : ... (varian kegiatan_id IS NULL);
  const max = row?.max_number ?? 0;
  return `${prefix}-${(max + 1).toString().padStart(2, '0')}`;
}
```

Dipakai `create()` (~baris 136) di luar transaksi. REPO INI SUDAH punya
pola benar di jalur `createMany` (`generateNextCodeForTx` dalam transaksi —
baca dan tiru). Situs serupa: `PrismaKegiatanRepository.ts:150`,
`PrismaRKAnggotaRepository.ts:165`, `PrismaIKURepository.ts:210`,
`PrismaProyekRepository.ts:330`, `PrismaRKKetuaRepository.ts:171`.

Partial unique index (migration `20260718120000_soft_delete_partial_uniques`)
menjaga keunikan kode aktif — P2002 adalah benturan yang diharapkan.

Pemetaan error repo: `unexpectedDomainError` untuk exception tak dikenal →
500. P2002 pada kode harusnya tidak pernah sampai ke user setelah plan ini.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Unit | `pnpm test:unit` | pass |
| Integration (DB wajib) | `pnpm test -- tests/integration/codegen-race.test.ts` | pass |
| Type check / lint | `pnpm type-check` · `pnpm lint` | exit 0 |

## Scope

**In scope**:
- `src/infrastructure/database/repositories/PrismaAktivitasRepository.ts`
- `PrismaKegiatanRepository.ts`, `PrismaRKAnggotaRepository.ts`,
  `PrismaIKURepository.ts`, `PrismaProyekRepository.ts`, `PrismaRKKetuaRepository.ts`
- Buat `tests/integration/codegen-race.test.ts`

**Out of scope**:
- Interface repository (`generateNextCode` tetap public API-nya bila ada
  pemanggil lain — `rg -n "generateNextCode" src/ tests/` untuk daftar).
- Perubahan bentuk kode (prefix/padding tetap).
- Use case/route.

## Git workflow

Branch `fix/011-codegen-race`; commit `fix(repositories): generateNextCode atomik + retry P2002`. Tidak push.

## Steps

### Step 1: Template perbaikan (exemplar Aktivitas)

Ubah `create()` agar code-gen + insert satu transaksi + bounded retry:

```ts
async create(data: ...): Promise<Aktivitas> {
  const MAX_ATTEMPTS = 3;
  for (let attempt = 1; ; attempt++) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const code = await this.generateNextCodeForTx(tx, data.rkAnggotaId, data.kegiatanId ?? null);
        // ... build row sama seperti sebelumnya, pakai tx.aktivitas.create
      });
    } catch (e) {
      if (attempt < MAX_ATTEMPTS && isUniqueCodeViolation(e)) continue; // P2002 pada index *_code_active_key
      throw e;
    }
  }
}
```

- `generateNextCodeForTx(tx, ...)` — sudah ada untuk Aktivitas (verifikasi);
  bila belum ada di repo lain, buat varian yang menerima `Prisma.TransactionClient`
  (query sama, `$queryRaw` di `tx`).
- Helper `isUniqueCodeViolation(e)`: Prisma `P2002` DAN meta target berisi
  nama index `code_active_key` (jangan retry P2002 FK/konstrain lain —
  biarkan lewat).
- Pertahankan bentuk return (toDomain dsb.) — behavior single-create tak
  berubah.

### Step 2: Replikasi ke 5 repository lainnya

Pola identik; baca tiap `create()` untuk tahu argumen code-gen-nya (scope
keunikan beda per entity — IKU per periode, proyek per rk-ketua, dsb.;
 `$queryRaw` existing sudah benar membatasi scope, cukup pindahkan ke dalam tx).

### Step 3: Integration test race

`tests/integration/codegen-race.test.ts` (DB `kinara_test`; helper
`createTestHierarchy` + `createTestPegawai`):
- Setup hierarchy minimal untuk aktivitas (paling mudah) DAN satu entity lain
  (pilih IKU atau kegiatan — buktikan template generik).
- `await Promise.all([repo.create(payload), repo.create(payload)])` dua kali
  (4 create total ke parent sama).
- Assert: SEMUA sukses; kode yang dihasilkan unik; tidak ada exception.

**Verify**: `pnpm test -- tests/integration/codegen-race.test.ts` → pass;
jalankan 3× berturut-turut untuk kestabilan.

## Test plan

Step 3. Positive path tetap dijaga unit/integration test create existing
(jalankan `pnpm test` penuh di akhir bila waktu mengizinkan).

## Done criteria

- [ ] `rg -n "generateNextCode\(" src/infrastructure` menunjukkan pemanggilan
      create-path berada dalam `$transaction` (review diff)
- [ ] `isUniqueCodeViolation` helper ada dan hanya retry P2002 index kode
- [ ] Integration race test hijau 3× berurutan
- [ ] `pnpm type-check` + `pnpm lint` + `pnpm test:unit` exit 0
- [ ] `plans/README.md` diperbarui

## STOP conditions

- Salah satu repository punya `create()` dengan side-effect tambahan (write
  relasi bersarang kompleks) yang membuat transaksi berubah semantik —
  laporkan repo mana, skip, lanjutkan sisanya.
- Race test gagal intermiten SETELAH fix (bukti masalah lebih dalam, mis.
  isolation level) — laporkan dengan skema kegagalan.

## Maintenance notes

- Konvensi baru: SEMUA code-generation sekuensial wajib tx + retry P2002 —
  berlaku juga untuk entity baru.
- `sortOrder` fractional indexing (default 65535) tidak terkait — jangan
  campur.
- Reviewer: pastikan retry TIDAK menelan P2002 dari unique constraint lain
  (mis. relasi link bahan) — cek kondisi nama index.
