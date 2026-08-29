# Plan 007: Dependency hygiene — security pins, lockfile sync, job CI build + unit-tanpa-DB

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- package.json package-lock.json pnpm-lock.yaml .github/workflows/ci.yml`
> Perubahan pada file-file ini sejak plan ditulis = baca dulu dan
> rekonsiliasi; jangan timpa pekerjaan orang lain. **Working copy mengalahkan HEAD.**

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED (bump postcss menyeret jalur build Tailwind; harus dibuktikan dengan `next build`)
- **Depends on**: 001 (job unit-tanpa-DB menguji kontrak plan 001)
- **Category**: deps / dx
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

`npm audit --package-lock-only` (dijalankan advisor pada working tree):
**31 vulnerabilities (6 moderate, 25 high)** — dan dua pin "security" di
`package.json` overrides JUSTRU berada di range vulnerable (`brace-expansion
5.0.8`, `postcss 8.5.20`), memblok `npm audit fix` non-breaking. Audit merah
permanen menenggelamkan advisory baru. Tambahan: CI tidak pernah menjalankan
`next build` (kegagalan RSC/cache-components hanya ketahuan di deploy) dan
tidak menjaga kontrak "unit tanpa DB".

Konstrain keras repo (AGENTS.md): **dua lockfile hidup berdampingan** —
`pnpm-lock.yaml` (lokal, pnpm 10.30) dan `package-lock.json` (CI pakai
`npm ci`). Setiap perubahan dependency HARUS menjaga keduanya konsisten.
Jangan menghapus/memilih salah satu.

## Current state

`package.json`:
- Baris 100-109 — `overrides` (npm): `vite 6.4.3`, `@auth/core 0.41.3`,
  `brace-expansion 5.0.8`, `@eslint/plugin-kit 0.3.4`, `esbuild 0.28.1`,
  `flatted 3.4.2`, `minimatch 9.0.7`, `picomatch 4.0.4`.
- Baris 110-121 — `pnpm.overrides`: sama PLUS `postcss 8.5.20` (blok npm TIDAK
  punya pin postcss → instalasi npm dan pnpm berbeda justru pada paket
  security-pinned).
- Advisories relevan (nama saja, cek ulang saat eksekusi — versi fixed bisa
  naik): `brace-expansion` (range mencakup ≤5.0.8), `postcss` (≤8.5.22),
  `js-yaml` 4.x, `nanoid` <3.3.18, `uuid` <11.1.1 (via firebase-admin),
  `deepmerge-ts` <8 (via prisma), `sharp` <0.35 (via next/firebase chain).
- Drift sekunder antar lockfile: `recharts`, `react-hook-form`, `@types/node`,
  `autoprefixer` beda patch (npm vs pnpm resolve beda).

`.github/workflows/ci.yml` — job `quality`: npm ci → prisma generate →
type-check → lint → migrate deploy → test → coverage. TIDAK ADA build. TIDAK
ADA job unit tanpa DB.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Cek versi fixed | `npm view <pkg> version` | versi terbaru |
| Audit | `npm audit --package-lock-only` | hitungan turun |
| Instal sinkron | `pnpm install` LALU `npm install` | kedua lockfile ter-update |
| Build | `pnpm build` | exit 0 |
| Unit tanpa DB | `pnpm test:unit` | pass |

## Scope

**In scope**:
- `package.json` (overrides kedua blok)
- `package-lock.json`, `pnpm-lock.yaml` (regenerasi)
- `.github/workflows/ci.yml`
- `.gitignore` (TIDAK — tidak perlu)

**Out of scope**:
- Menghapus/memilih lockfile; mengganti package manager (keputusan eksplisit
  yang belum diambil — AGENTS.md).
- Upgrade major next-auth/zod/tailwind (posture, bukan plan ini).
- Menghapus `recharts` (dead dep — dicatat di README; bisa jadi commit
  terpisah bila operator setuju, JANGAN campur di sini).
- Job Playwright E2E (butuh env Menara; ditunda).

## Git workflow

Branch `chore/007-deps-ci`; commit: `chore(deps): naikkan pin security overrides`,
`chore(deps): sinkron pnpm-lock dan package-lock`, `ci: tambah job build dan unit`. Tidak push.

## Steps

### Step 1: Naikkan pin overrides

Untuk tiap paket: cek versi fixed minimum via
`npm view <pkg> version` dan `npm audit --package-lock-only | grep <pkg>`
(range advisory), lalu naikkan pin DI KEDUA BLOK overrides ke versi fixed
terendah yang ≥ minimum (boleh versi terbaru stabil minor-terdekat):
- `brace-expansion` → > 5.0.8 (fixed terdekat; cek `npm view brace-expansion versions --json | tail`)
- `postcss` → > 8.5.22, DAN tambahkan pin yang sama ke blok npm `overrides`
  (menyamakan kedua instalasi).
- `js-yaml`/`nanoid`/`uuid`/`deepmerge-ts`: cek dulu apakah `npm audit fix`
  (Step 2) menyelesaikan tanpa override; hanya tambahkan override bila
  audit fix gagal karena range semantik manifest.

Biarkan `vite`, `@auth/core`, `esbuild`, `@eslint/plugin-kit`, `flatted`,
`minimatch`, `picomatch` apa adanya kecuali audit menunjuk mereka.

**Verify**: `node -e "const p=require('./package.json'); console.log(p.overrides, p.pnpm.overrides)"` → pin postcss identik di kedua blok.

### Step 2: Regenerasi KEDUA lockfile + audit fix

1. `pnpm install` (update pnpm-lock.yaml).
2. `npm install` (update package-lock.json).
3. `npm audit fix --package-lock-only` bila masih ada yang fixable non-breaking;
   ulangi `npm install` bila manifest berubah.
4. `sharp`/`deepmerge-ts` via `next`/`firebase-admin`: bila tidak bisa dinaikkan
   tanpa breaking (`--force`), BIARKAN — catat sebagai residual di laporan,
   jangan override paksa (`sharp` dipakai next image; paksaan bisa merusak).

**Verify**: `npm audit --package-lock-only` → jumlah high turun signifikan;
`node -e` cek versi kunci di kedua lockfile sama: next, react, prisma, next-auth, postcss, brace-expansion.

### Step 3: Build lokal

`pnpm build` — buktikan bump postcss/esbuild tidak merusak jalur Tailwind/Next.

**Verify**: exit 0; TIDAK ada error build baru dibanding sebelum perubahan.

### Step 4: Job CI `build` + `unit`

Tambahkan ke `.github/workflows/ci.yml` (paralel dengan `quality`, TANPA
service postgres untuk job unit):

```yaml
  build:
    runs-on: ubuntu-latest
    env:
      DATABASE_URL: postgresql://placeholder:placeholder@localhost:5432/placeholder
      AUTH_SECRET: ci-build-secret-key-minimum-32-chars
      NEXTAUTH_SECRET: ci-build-secret-key-minimum-32-chars
      AUTH_URL: http://localhost:3000
      NEXTAUTH_URL: http://localhost:3000
      CRON_SECRET: ci-build-secret
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx prisma generate
      - run: npm run build

  unit:
    runs-on: ubuntu-latest   # TANPA service postgres — menjaga kontrak DB-free
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx prisma generate
      - run: npm run test:unit
```

**Verify**: `npx action-validator .github/workflows/ci.yml` bila tersedia,
atau minimal `node -e "require('js-yaml').load(require('fs').readFileSync('.github/workflows/ci.yml'))"`
→ parse OK (js-yaml tersedia transitif; bila tidak, gunakan `npx --yes js-yaml` TIDAK perlu — cukup pastikan indentasi YAML valid dengan linter pilihan).

## Test plan

- Tidak ada test baru (infra changes). Gerbang: Step 3 build + CI hijau
  setelah push (verifikasi CI di luar eksekusi lokal — laporkan bahwa
  verifikasi final menunggu push, jangan klaim hijau CI lokal).

## Done criteria

- [ ] `npm audit --package-lock-only`: jumlah high < sebelumnya; residual tercatat
- [ ] Pin `postcss` identik di kedua blok overrides; kedua lockfile ter-regenerasi
- [ ] `pnpm build` exit 0
- [ ] `ci.yml` memuat job `build` dan `unit` (unit tanpa service postgres)
- [ ] `pnpm test:unit` masih hijau; `pnpm type-check` exit 0
- [ ] `plans/README.md` diperbarui

## STOP conditions

- `pnpm build` gagal setelah bump postcss dan penyebabnya jelas dari paket
  pin — mundurkan pin postcss satu patch ke atas minimum fixed berikutnya;
  bila tetap gagal, STOP dengan log build.
- `npm install` dan `pnpm install` tidak bisa sama-sama resolve pin yang sama
  (konflik peer) — laporkan, jangan pilih satu lockfile untuk "menang".
- `next build` job CI butuh env yang tidak bisa di-dummy (mis. Redis wajib) —
  laporkan pesan errornya; jangan menambah service yang tidak perlu.

## Maintenance notes

- Setiap penambahan dependency ke depan: jalankan `pnpm install` DAN
  `npm install` berurutan + cek versi kunci — konvensi dual-lockfile.
- Residual advisories (sharp dkk.) tercatat di laporan eksekusi — jadikan
  input evaluasi upgrade next/firebase-admin berikutnya.
- Reviewer: diff lockfile besar adalah EKSPEKTASI; reviewer hanya perlu cek
  versi kunci (next/react/prisma/next-auth/postcss) konsisten antar lockfile.
