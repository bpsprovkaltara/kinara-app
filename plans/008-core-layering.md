# Plan 008: Core layering — hapus 9 impor Prisma/infrastructure dari src/core

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- src/core/ src/application/composition/ src/infrastructure/auth/auth.ts src/app/api/v1/auth/login/route.ts`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P2
- **Effort**: M–L
- **Risk**: MED (jalur approval/release — transaksi harus identik; test wajib hijau sebelum-sesudah)
- **Depends on**: 001 (baseline test hijau sebagai jaring pengaman)
- **Category**: tech-debt
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

Invariant AGENTS.md: "`src/core/` tidak boleh mengimpor Next.js, Prisma, atau
modul infrastructure." Saat ini 9 file core melanggar — termasuk RUNTIME
import `prisma` singleton (`AuthenticateCredentials.ts:8`) dan value-import
`PrismaClient` di 5 use case penugasan-target (jalur approval), plus
`LaporanBulananBuilder`, `CloseSiklusPenugasan`, `GenerateLaporanBulanan`.
Akibat: core tidak bisa di-unit-test tanpa database dan dependency arrow
menunjuk keluar.

## Current state

File pelanggar (semua `rg -n "infrastructure|generated-client" src/core` pada
`1b0bc67`; verifikasi ulang sebelum mulai — jumlah bisa bertambah):

1. `src/core/use-cases/auth/AuthenticateCredentials.ts:7-11` —

```ts
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { prisma } from '@/infrastructure/database/prisma/client';
...
import type { MobileIdentity } from '@/infrastructure/auth/mobile-jwt';
...
export async function authenticateCredentials(input: unknown, database: AuthDatabase = prisma): Promise<MobileIdentity | null> {
```

(type `AuthDatabase = Pick<PrismaClient,'user'>`, baris 15.)

2. `src/core/use-cases/penugasan-target/CreatePenugasanTarget.ts:10`,
   `TerimaPenugasanTarget.ts:10`, `ApprovePenugasanTarget.ts:11`,
   `RejectPenugasanTarget.ts:11`, `AjukanRevisiPenugasanTarget.ts:10` —
   `import { PrismaClient } from '@/infrastructure/database/prisma/generated-client'`
   dipakai sebagai tipe constructor `private prisma: PrismaClient` untuk
   query `anggotaTim.findFirst` dan sejenis. Contoh
   `ApprovePenugasanTarget.ts:23-27`:

```ts
export class ApprovePenugasanTargetUseCase {
  constructor(
    private repository: IPenugasanTargetRepository,
    private prisma: PrismaClient,
  ) {}
```

3. `src/core/services/LaporanBulananBuilder.ts:11`,
   `src/core/use-cases/siklus-penugasan/CloseSiklusPenugasan.ts:12`,
   `src/core/use-cases/laporan-bulanan/GenerateLaporanBulanan.ts:18` (type-only).

Konvensi target: dependency mengalir ke dalam; wiring HANYA di
`src/application/composition/`. Pemanggil saat ini:
- `authenticateCredentials` dipanggil langsung oleh
  `src/app/api/v1/auth/login/route.ts:37` dan (kemungkinan) authorize
  callback NextAuth di `src/infrastructure/auth/` — `rg -n "authenticateCredentials" src/ tests/` untuk daftar lengkap.
- Use case penugasan-target di-wire di `src/application/composition/penugasan-target.ts`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Invariant check | `rg -n "from '@/infrastructure|from '@prisma|generated-client" src/core/` | 0 match (setelah selesai) |
| Unit | `pnpm test:unit` | pass (hijau SEBELUM dan SESUDAH) |
| Type check / lint | `pnpm type-check` · `pnpm lint` | exit 0 |

## Scope

**In scope**:
- 9 file core di atas (+ file pelanggar baru yang ditemukan drift check, bila polanya sama)
- `src/application/composition/auth.ts` (buat), `penugasan-target.ts`,
  `siklus-penugasan.ts`, `laporan-bulanan.ts` (wiring)
- `src/app/api/v1/auth/login/route.ts` (ganti pemanggilan), `src/infrastructure/auth/auth.ts`
  bila ikut memanggil `authenticateCredentials`
- Buat `src/core/ports/` (tipe struktural)
- Test yang ada (retarget mock bila perlu); TANPA test behavior baru

**Out of scope**:
- `src/shared/validations`, `src/shared/utils` (boleh diimpor core — bukan infrastructure)
- Refactor jalur bisnis; perubahan perilaku APA PUN
- Plan 009 (route V2) — jangan konversi route di sini kecuali pemanggilan auth

## Git workflow

Branch `refactor/008-core-layering`; commit per kelompok: `refactor(core): port database untuk use case auth`, `refactor(core): port prisma penugasan-target`, dst. Tidak push.

## Steps

### Step 0: Baseline

`pnpm test:unit` → hijau. Simpan daftar pelanggar aktual:
`rg -ln "from '@/infrastructure|from '@prisma|generated-client" src/core/ > /tmp/core-violations-before.txt`.
Bila daftar > 12 file, STOP dan laporkan (scope melebihi asumsi plan).

### Step 1: Port + MobileIdentity

Buat `src/core/ports/database.ts` dan `src/core/ports/auth.ts`:

```ts
// src/core/ports/database.ts
/**
 * Port database minimal milik core. Tipe struktural — TANPA impor Prisma.
 * Composition meng-inject prisma singleton yang structurally-compatible.
 */
export interface AnggotaTimReader {
  anggotaTim: {
    findFirst(args: unknown): Promise<{ id: string } | null>;
  };
}
// (perluas per kebutuhan nyata tiap use case — lihat Step 2)

// src/core/ports/auth.ts
/** Identitas hasil autentikasi — subset struktural MobileIdentity. */
export interface AuthIdentity {
  id: string; email: string; name?: string | null; image?: string | null;
  pegawai: { id: string; nip: string; namaLengkap: string; jabatan?: string | null; role: string; unitKerja?: { id: string; code: string; name: string } | null };
}
```

Catatan: `args: unknown` di port membuat kehilangan type-safety Prisma di
core — SENGATJA dan dapat diterima: keamanan tipe query dijaga di level
repository/infra + test. Alternatif yang lebih ketat (menyalin tipe payload)
boleh bila ringkas. Komentari trade-off ini di file port (bahasa Indonesia).

### Step 2: Use case penugasan-target (5 file)

Per file: ganti `private prisma: PrismaClient` dengan tipe port yang menyebut
model yang benar-benar dipakai (baca body: biasanya `anggotaTim.findFirst`,
mungkin `penugasanTarget`/`tim`) — definisikan interface port spesifik di
file port (mis. `PenugasanTargetDb`) mengikuti bentuk `AnggotaTimReader`.
Hapus impor generated-client. Jangan ubah logika `execute`.

`src/application/composition/penugasan-target.ts`: pastikan tetap meng-inject
`prisma` (structurally satisfies port — perbaiki bila signature tak cocok).

### Step 3: AuthenticateCredentials

1. Hapus `import { prisma } ...` dan impor `PrismaClient`; ganti
   `AuthDatabase` dengan port struktural di `src/core/ports/database.ts`:
   `interface UserReader { user: { findUnique(args: unknown): Promise<unknown> } }`
   (sesuaikan dengan akses field di body — baca sisa file).
2. Hapus parameter default `= prisma` → parameter wajib.
3. Ganti `MobileIdentity` impor infra dengan `AuthIdentity` dari port;
    deklarasikan return `Promise<AuthIdentity | null>`. Bila pemanggil
    butuh field lebih (mis. `unitKerja`), tambahkan ke port — JANGAN
    mengembalikan tipe infra.
4. Buat `src/application/composition/auth.ts`:

```ts
import { prisma } from '@/infrastructure/database/prisma/client';
import { authenticateCredentials } from '@/core/use-cases/auth/AuthenticateCredentials';
export function resolveAuthenticateCredentials() {
  return (input: unknown) => authenticateCredentials(input, prisma);
}
```

5. Update pemanggil (`login/route.ts` + `rg` hasil Step 0) memakai resolver;
   NextAuth authorize callback di `src/infrastructure/auth/` — infra BOLEH
   impor composition? TIDAK — composition mengimpor infra untuk wiring;
   arah sebaliknya (infra → composition) diperbolehkan secara arah
   dependency-kedalaman sama, tapi konvensi repo: wiring di composition.
   Bila callback di infra, inject via parameter/closure saat wiring NextAuth
   handler, atau panggil `authenticateCredentials(input, prisma)` langsung
   dari infra (infra mengimpor core — BOLEH). Pilih opsi kedua bila wiring
   NextAuth tidak lewat composition.

### Step 4: LaporanBulananBuilder, CloseSiklusPenugasan, GenerateLaporanBulanan

Type-only → ganti dengan port struktural serupa (Step 1-2 pola).
`GenerateLaporanBulananUseCase` constructor menerima `prisma` dari
composition (`laporan-bulanan.ts:18`) — tetap inject, hanya tipe berubah.

### Step 5: Gate invariant

`rg -n "from '@/infrastructure|from '@prisma|generated-client" src/core/` → 0.
`pnpm test:unit` hijau (test yang mock pemanggilan lama perlu retarget —
mis. `authenticate-credentials.test.ts` sekarang wajib pass argumen kedua).

## Test plan

- Tidak ada test behavior baru; SEMUA test existing harus tetap hijau tanpa
  perubahan assertion (mock boleh disesuaikan signature-nya).
- Gate: rg invariant + type-check + lint.

## Done criteria

- [ ] `rg -n "from '@/infrastructure|from '@prisma|generated-client" src/core/` kosong
- [ ] `pnpm test:unit` hijau; `pnpm test` (integration, `kinara_test`) hijau
- [ ] `pnpm type-check` + `pnpm lint` exit 0
- [ ] Diff tidak mengubah satu pun behavior (`git diff` review: hanya
      import/tipe/wiring)
- [ ] `plans/README.md` diperbarui

## STOP conditions

- Sebuah use case butuh > 3 model Prisma dengan argumen kompleks
  (include bersarang dalam transaksi) — port struktural jadi tidak praktis;
  STOP untuk use case itu, laporkan, lanjutkan sisanya.
- Test penugasan-target gagal SETELAH perubahan tipe padahal wiring benar —
  berarti ada behavioral coupling tersembunyi; STOP total dan laporkan.
- `auth.ts` NextAuth callback ternyata kompleks menggantung pada
  `MobileIdentity` penuh — laporkan bentuk field yang dibutuhkan sebelum
  memotong.

## Maintenance notes

- KONVENSI BARU: use case core yang butuh query lintas-agregat mendeklarasikan
  port di `src/core/ports/` dan composition meng-inject prisma. Jangan
  kembali mengimpor generated-client dari core.
- Plan 009 (auth/me use case) memakai `composition/auth.ts` hasil plan ini.
- Reviewer: fokus pada (1) tidak adanya perubahan klausa where/transaction,
  (2) port tidak membocor tipe Prisma via generic.
