# Plan 001: Test baseline — unit gate bebas DB + test auth boundary + 4 policy

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> perintah verifikasi dan konfirmasi hasilnya sebelum lanjut. Bila kondisi
> "STOP conditions" terjadi, berhenti dan laporkan — jangan berimprovisasi.
> Setelah selesai, update baris status plan ini di `plans/README.md`.
>
> **Drift check (jalankan dulu)**:
> `git diff --stat 1b0bc67..HEAD -- tests/unit/siklus-penugasan/close-due-cycles.test.ts vitest.unit.config.ts src/app/api/v1/auth/login/route.ts src/app/api/v1/auth/me/route.ts src/application/policies/`
> Bila ada file yang berubah, bandingkan excerpt "Current state" dengan kode
> hidup; mismatch = STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

`pnpm test:unit` kontraknya berjalan TANPA database (AGENTS.md tabel verifikasi),
tetapi `tests/unit/siklus-penugasan/close-due-cycles.test.ts` membuat
`new PrismaClient()` nyata — tanpa loader `.env.test` di `vitest.unit.config.ts`,
tanpa PostgreSQL lokal test gagal koneksi; dengan `.env` default ia menulis ke
database development. Selain itu: endpoint publik satu-satunya
(`/auth/login` — rate limit + anti-enumeration) dan `/auth/me` tidak punya test
sama sekali, dan 4 policy otorisasi (siklus, laporan-bulanan, tim-bahan,
unit-scope) tidak punya test langsung. Plan ini adalah prasyarat bagi plan
refactor 008–011.

## Current state

- `vitest.unit.config.ts` — config unit murni; `include: ['tests/unit/**/*.test.ts']`,
  TANPA env loader, TANPA globalSetup. Ada alias `'next/server'` → `tests/mocks/next-server.ts`.
- `tests/unit/siklus-penugasan/close-due-cycles.test.ts` — header komentarnya
  sendiri mengakui: "Menggunakan PrismaClient nyata (test DB) karena use case
  memanggil Prisma langsung". Baris 24: `const prisma = new PrismaClient();`.
  Memakai helper `../../utils/test-helpers` (import relatif — kedalaman sama
  dari `tests/integration/siklus-penugasan/`).
- `src/app/api/v1/auth/login/route.ts` — POST publik: cap body 2KiB (baris
  24–32), key rate limit dari `clientIp()` + email (baris 34), `isBlocked` →
  429 + `Retry-After: 900` (baris 35), kegagalan kredensial → 401 generik
  "Email atau password salah" + `recordFailure` (baris 38–41), sukses →
  `clear` + token Bearer (baris 42–44). `clientIp` mengembalikan `'unknown'`
  kecuali `TRUST_PROXY === 'true'`.
- `src/app/api/v1/auth/me/route.ts` — GET: `session.user.id` → query pegawai
  aktif; pegawai non-AKTIF/terhapus → 401 `no-store`.
- `src/application/policies/access-siklus-policy.ts` (~58 baris),
  `access-laporan-bulanan-policy.ts` (~99 baris),
  `access-tim-bahan-policy.ts` (~47 baris),
  `unit-scope-policy.ts` (~86 baris) — export fungsi `evaluate*`; belum ada
  file test yang mengimpornya.
- Pola test policy exemplar: `tests/unit/application/policies/access-aktivitas-policy.test.ts`
  — mock prisma sebagai objek polos `as any` per kasus (admin bypass, owner,
  ketua, outsider). IKUTI pola ini.
- Konvensi: komentar test bahasa Indonesia; `describe`/`it` bahasa Indonesia
  atau Inggris sederhana — samakan dengan exemplar.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Unit tanpa DB | `pnpm test:unit` | all pass, TANPA koneksi PostgreSQL (pastikan `pg_isready`/server lokal tidak wajib — jika ragu, jalankan dengan `DATABASE_URL` sengaja salah: `DATABASE_URL=postgres://invalid pnpm test:unit` tetap hijau) |
| Unit terarah | `pnpm test:unit -- tests/unit/api/auth-login.test.ts` | pass |
| Type check | `pnpm type-check` | exit 0 |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope**:
- `git mv tests/unit/siklus-penugasan/close-due-cycles.test.ts tests/integration/siklus-penugasan/close-due-cycles.test.ts` (buat direktori bila perlu)
- Buat `tests/unit/api/auth-login.test.ts`
- Buat `tests/unit/api/auth-me.test.ts`
- Buat `tests/unit/application/policies/access-siklus-policy.test.ts`
- Buat `tests/unit/application/policies/access-laporan-bulanan-policy.test.ts`
- Buat `tests/unit/application/policies/access-tim-bahan-policy.test.ts`
- Buat `tests/unit/application/policies/unit-scope-policy.test.ts`

**Out of scope**:
- Mengubah source route/policy apa pun — plan ini test SAJA. Bila test
  menemukan bug implementasi: catat di laporan, jangan perbaiki di sini.
- `tests/setup.ts`, kedua config vitest, CI.
- Test untuk bearer/JWT (sudah ada: `bearer-auth.test.ts`, `mobile-jwt.test.ts`).

## Git workflow

- Branch `fix/001-test-baseline` bila operator meminta branch; commit per unit
  logis dengan gaya repo: `test(auth): ...`, `test(policies): ...` (bahasa
  Indonesia seperti `git log`). JANGAN push/PR tanpa instruksi.

## Steps

### Step 1: Pindahkan test DB-dependent keluar dari unit gate

`git mv tests/unit/siklus-penugasan/close-due-cycles.test.ts tests/integration/siklus-penugasan/close-due-cycles.test.ts`.
Perbaiki import helper bila path relatif berubah (seharusnya tidak:
`../../utils/test-helpers` tetap valid dari kedalaman yang sama).

**Verify**: `rg -n "PrismaClient" tests/unit/` → tidak ada file test yang
menginstansiasi `new PrismaClient()`. Lalu `pnpm test:unit` → hijau.

### Step 2: Test auth login boundary

Buat `tests/unit/api/auth-login.test.ts`. Import handler POST dari
`@/app/api/v1/auth/login/route`. Mock dengan `vi.mock`:
- `@/core/use-cases/auth/AuthenticateCredentials` → `authenticateCredentials`
- `@/infrastructure/auth/login-rate-limit` → `loginRateLimiter` (spy: `isBlocked`,
  `recordFailure`, `clear`, `key`)
- `@/infrastructure/auth/mobile-jwt` → `signMobileToken`

Bangun `Request` polos (`new Request('http://localhost/api/v1/auth/login', {method:'POST', ...})`).

Kasus wajib:
1. `isBlocked=true` → status 429, header `Retry-After: 900`, body error
   "Terlalu banyak percobaan login", `authenticateCredentials` TIDAK dipanggil.
2. Kredensial salah (`authenticateCredentials` → null) → 401, pesan generik
   "Email atau password salah" (bukan penyebab spesifik), `recordFailure`
   dipanggil sekali.
3. Sukses → 200, `data.token` ada, `data.tokenType === 'Bearer'`,
   `clear` dipanggil, `recordFailure` tidak.
4. Body bukan JSON → 401 generik (bukan 500).
5. `content-length` header > 2048 → 401 generik.

### Step 3: Test auth/me

Buat `tests/unit/api/auth-me.test.ts`. Mock `@/infrastructure/auth/auth`
(`auth`) dan prisma singleton `@/infrastructure/database/prisma/client`
(`prisma.user.findFirst`). Kasus:
1. Session null → 401.
2. Pegawai `status !== 'AKTIF'` / `deletedAt` terisi (findFirst → null) → 401
   + header `Cache-Control: no-store`.
3. Sukses → 200 `{ success: true, data: { ...pegawai } }`.

### Step 4: Test 4 policy

Satu file per policy, pola mock exemplar `access-aktivitas-policy.test.ts`.
BACA dulu isi tiap policy untuk mengetahui model & fungsi yang di-query, lalu
tulis kasus: admin bypass (bila policy punya), ketua, anggota/member sah,
outsider ditolak (`allowed:false`), resource tidak ditemukan. Untuk
`unit-scope-policy.ts` ikuti semantic fungsi yang ada di file (baca dulu).
Minimum 4–5 kasus per file, assert `allowed`/`reason`/`context`.

**Verify**: `pnpm test:unit -- tests/unit/application/policies/` → semua hijau.

## Test plan

- Semua test baru ada di daftar Step 2–4; tidak mengubah test existing.
- Verifikasi akhir: `DATABASE_URL=postgres://invalid pnpm test:unit` → hijau
  (membuktikan unit gate bebas DB).

## Done criteria

- [ ] `pnpm test:unit` hijau dan `rg -n "new PrismaClient" tests/unit/` kosong
- [ ] `DATABASE_URL=postgres://invalid pnpm test:unit` hijau
- [ ] `pnpm test -- tests/integration/siklus-penugasan/close-due-cycles.test.ts`
      tetap hijau (butuh `kinara_test` via `.env.test`; jalankan
      `bash scripts/test-setup.sh` bila belum)
- [ ] `pnpm type-check` dan `pnpm lint` exit 0
- [ ] Tidak ada file di luar scope yang berubah (`git status`)
- [ ] Baris status di `plans/README.md` diperbarui

## STOP conditions

- Handler/route di "Current state" tidak cocok dengan excerpt (drift).
- Mock `next/server` menyebabkan error yang tidak bisa diselesaikan dengan
  pola alias yang ada di kedua config vitest.
- Test menemukan bug implementasi nyata (mis. rate limit tidak terpicu) —
  LAPORKAN, jangan perbaiki source di plan ini.

## Maintenance notes

- Plan 007 (opsional) menambah job CI `test:unit` tanpa service postgres untuk
  menjaga kontrak ini secara otomatis.
- Test policy di sini memakai mock prisma polos — bila policy berubah query
  shape, mock harus mengikuti; test integrasi tetap penjaga kebenaran SQL.
