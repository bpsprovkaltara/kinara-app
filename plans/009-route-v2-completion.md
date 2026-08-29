# Plan 009: Route V2 completion — konversi 12 route legacy + ekstraksi use case auth/me

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- src/app/api/v1/`
> Route list di plan ini snapshot `1b0bc67`; enumerasi ulang di Step 1 —
> daftar aktual menang.

## Status

- **Priority**: P2
- **Effort**: M–L
- **Risk**: MED (klien mobile hidup di atas bentuk respons route-route ini — snapshot WAJIB sebelum ubah)
- **Depends on**: 001 (baseline), 008 (composition/auth.ts untuk auth/me)
- **Category**: tech-debt
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

Dua kontrak error hidup bersamaan: 12 dari 93 route file tidak memakai
`withErrorMapping` (try/catch manual + `NextResponse.json({error})` polos),
dan `GET /api/v1/auth/me` — endpoint bootstrap mobile-critical — menjalankan
query Prisma INLINE di route tanpa use case/envelope V2. Route legacy ini
melewati telemetry dan pemetaan error terpadu, dan polanya jadi contoh buruk
bagi route baru.

## Current state

Pola Route V2 target (AGENTS.md): `withErrorMapping()` → auth → validasi Zod
dari `src/shared/validations/` → policy → resolve use case dari
`src/application/composition/` → `unwrap(await useCase.execute(...))` →
invalidasi cache → `ok()`/`created()`/`noContent()`.

Contoh pelanggar terverifikasi:

`src/app/api/v1/auth/me/route.ts` (file penuh, 17 baris) — query inline:

```ts
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const user = await prisma.user.findFirst({ ... });
  if (!user?.pegawai) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, ... });
  return NextResponse.json({ success: true, data: { ...user, pegawai: user.pegawai } }, { headers: { 'Cache-Control': 'no-store' } });
}
```

`src/app/api/v1/rencana-kinerja/route.ts:17-38` — manual `try` +
`mapErrorToHttp` + validasi `if (!periodeId)` tanpa Zod.
Pelanggar lain (audit `1b0bc67`): `integrations/menara/sync/route.ts`,
`integrations/menara/unit-mappings/route.ts`, `search/route.ts`,
`upload/route.ts`, `cron/integrations/menara/route.ts`, + ~5 file lain —
Step 1 meng-enumerasi definitif.

Envelope kontrak: sukses `{ "success": true, "data": ... }`; error
`{ "error", "code", "details"? }` — `ok(data, meta)` menyebar `meta` ke root.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Enumerasi | `rg -L --files-without-match "withErrorMapping" src/app/api/v1 --glob '**/route.ts'` | daftar target |
| Unit terarah | `pnpm test:unit -- tests/unit/api` | pass |
| Integration | `pnpm test -- tests/api` | pass |
| Type check / lint | `pnpm type-check` · `pnpm lint` | exit 0 |

## Scope

**In scope**:
- Route file di daftar Step 1 (≈12 file) di bawah `src/app/api/v1/`
- Buat `src/core/use-cases/auth/GetAuthProfile.ts` + entry di
  `src/application/composition/auth.ts` (dari plan 008)
- Test snapshot `tests/unit/api/route-v2-snapshots.test.ts` (buat)
- `src/shared/validations/` — skema Zod yang ternyata belum ada untuk query/body route yang dikonversi

**Out of scope**:
- Route yang sudah V2; UI/hook presentation.
- Menambah endpoint baru; mengubah path/metode.
- `docs/api.md` (plan 012).
- Perilaku otorisasi (bukan plan ini — 002/003).

## Git workflow

Branch `refactor/009-route-v2`; commit: `test(api): snapshot respons route legacy`, lalu `refactor(api): konversi <route> ke V2` per kelompok (auth/me sendiri, menara+search, upload, cron, sisanya). Tidak push.

## Steps

### Step 1: Enumerasi + snapshot DULU

1. `rg -L --files-without-match "withErrorMapping" src/app/api/v1 --glob '**/route.ts'` → daftar final target.
2. Tulis `tests/unit/api/route-v2-snapshots.test.ts`: untuk setiap route target,
   mock dependensi (auth, prisma/composition, upstream Menara, fs untuk
   upload) dan PIN: (a) respons sukses — status + body persis; (b) satu
   respons error per route (mis. session null, atau error use case).
   Untuk `auth/me`: pin body sukses `{ success: true, data: { id, email, name, image, pegawai: {...} } }`
   + header `Cache-Control: no-store` + 401 inactive.
3. Jalankan — semua snapshot hijau terhadap kode LAMA. INI gerbang: bila
   snapshot tidak bisa dibuat stabil (route terlalu bergantung IO nyata),
   tandai route itu "manual-verify" dan keluarkan dari konversi (laporkan).

### Step 2: auth/me → use case

1. `src/core/use-cases/auth/GetAuthProfile.ts` — use case menerima `userId`,
   memakai port `UserReader` (plan 008) untuk query `findFirst` (pindahkan
   klausa where verbatim: `deletedAt: null, isActive: true, pegawai: { deletedAt: null, status: 'AKTIF' }`
   dan select verbatim). Return `Result<{user}|null>` pola use case lain
   (`ok/err` dari `@/shared-kernel/result`).
2. `composition/auth.ts`: `resolveGetAuthProfileUseCase()`.
3. Route: pertahankan `withErrorMapping` wrapper? Route ini mempertahankan
   envelope manual `{success,error}` + `no-store` — KONTRAK MOBILE. Bentuk
   `ok()` kompatibel untuk sukses; untuk 401 gunakan throw
   `AppError('AUTHENTICATION_ERROR')` (dari plan 006) DAN pertahankan header
   `no-store` — bila `mapErrorToHttp` tidak membawa header kustom, tulis
   respons manual dalam `withErrorMapping` block (return NextResponse langsung
   BOLEH di dalam wrapper V2 bila kontrak header menuntut). Snapshot test
   menjamin kesetaraan.

### Step 3: Konversi route manual-try/catch

Per route (kelompok commit): ganti try/catch manual dengan
`withErrorMapping`, validasi input ad-hoc dengan skema Zod
(`src/shared/validations/<domain>.validation.ts` — tambah bila belum ada,
model dari skema sebelah), respons `NextResponse.json({error})` → throw
AppError bermakna. KHUSUS:
- `upload/route.ts`: PESAN 400 PERSIS dipertahankan ("Format file tidak
  didukung. Gunakan PDF, Word, Excel, PNG, JPEG, atau MP4.", "Ukuran file
  maksimal 10MB.", "Isi file tidak sesuai format yang didukung.", 413 kuota);
  multipart tidak lewat Zod — validasi file manual tetap.
- `cron/*`: WAJIB tetap memanggil `isValidCronSecret(request.headers.get('x-cron-secret'))`
  fail-closed — withErrorMapping hanya pembungkus.
- `integrations/menara/*`: respons sukses bentuknya mungkin bukan envelope
  `ok()` standar — snapshot menentukan; pertahankan bentuk lama bila berbeda
  (gunakan NextResponse manual di dalam wrapper, beri komentar alasan).
- `search/route.ts` + `rencana-kinerja/route.ts`: konversi penuh; `search`
  punya cache invalidation — pertahankan urutan (write sukses → invalidate).

### Step 4: Gate

Snapshot test harus tetap hijau TANPA perubahan assertion (bukan di-update!).

## Test plan

- Snapshot test (Step 1) = jaring pengaman; tetap hijau setelah konversi.
- `pnpm test -- tests/api` integration hijau.

## Done criteria

- [ ] `rg -L --files-without-match "withErrorMapping" src/app/api/v1 --glob '**/route.ts'`
      → kosong (atau hanya route "manual-verify" yang tercatat alasannya)
- [ ] Snapshot test hijau tanpa perubahan assertion pasca-konversi
- [ ] `GET /api/v1/auth/me` logikanya ada di use case + composition
- [ ] `pnpm type-check` + `pnpm lint` + `pnpm test:unit` hijau
- [ ] `plans/README.md` diperbarui

## STOP conditions

- Snapshot respons route berubah setelah konversi dan tidak bisa dipulihkan
  persis — mundur commit route itu, laporkan delta-nya.
- Route cron kehilangan cek `isValidCronSecret` akibat refaktor wrapper —
  revert langsung, laporkan.
- Route yang dikonversi ternyata dipakai klien mobile dengan kontrak beda
  (cek `../kinara-mobile` bila ada di sebelah repo) — laporkan sebelum lanjut.

## Maintenance notes

- Route V2 kini LENGKAP — reviewer PR baru wajib menolak route tanpa
  `withErrorMapping`.
- Skema Zod baru yang ditambahkan di sini menjadi tempat reference
  docs/api.md (plan 012).
- Menara sync route respons non-standar (bila snapshot menunjukkan) —
  kandidat normalisasi TERPISAH dengan koordinasi klien.
