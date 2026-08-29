# Plan 012: docs/api.md — regenerasi dari route tree + guard drift

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- docs/api.md src/app/api/v1/`
> Route tree menang atas plan ini — enumerasi ulang di Step 1.

## Status

- **Priority**: P2
- **Effort**: M (mekanis, tapi luas — 91 route file)
- **Risk**: LOW (docs only)
- **Depends on**: 009 disarankan (konversi V2 selesai → dokumentasi final), bukan keras
- **Category**: docs
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

`docs/api.md` (426 baris) mendokumentasikan API yang sebagian tidak pernah
ada atau sudah di-rename: `task-item` (sekarang `aktivitas`, enum berbeda:
`StatusAktivitas` dengan `REVIEW|REVIEWED|REVISI`, bukan
`TODO|IN_PROGRESS|DONE|BLOCKED`), `/organizations` (tidak pernah ada —
AGENTS.md eksplisit tidak ada model Organization), `PATCH /periode/[id]`
(tidak ada). Header mengklaim "All endpoints require a valid NextAuth
session" — salah untuk `POST /auth/login` (publik, bearer) dan cron
(`x-cron-secret`). ~60 dari 91 route file tidak terdokumentasi sama sekali
(auth, notifications, device-tokens, dashboard, search, laporan-bulanan,
siklus-penugasan, penugasan-target, bahan, upload, integrations menara/kipapp,
cron, dll). Klien mobile (`../kinara-mobile`) dan kontributor membangun di
atas referensi yang menyesatkan — lebih buruk daripada tidak ada.

## Current state

- `docs/api.md:3` — "All endpoints require a valid NextAuth session (JWT
  cookie). Unauthenticated requests return 401." (salah).
- Seksi IKU (baris 32+) — format & envelope sudah benar, pertahankan gayanya
  sebagai template seksi.
- Route tree nyata: `src/app/api/v1/**/route.ts` (91 file, 25 grup: aktivitas,
  anggota-tim, auth, bahan, cron, dashboard, device-tokens, iku, integrations,
  jabatan, kategori-pekerjaan, kegiatan, laporan-bulanan, notifications,
  pegawai, penugasan-target, periode, proyek, rencana-kinerja, rk-anggota,
  rk-ketua, search, siklus-penugasan, tim, unit-kerja, wilayah, upload(s)).
- Envelope & pemetaan status benar di api.md baris 5-28 — TINGGALKAN, plus
  tambah `AUTHENTICATION_ERROR` → 401 (plan 006) bila 006 sudah dieksekusi.
- Sumber parameter/body: skema Zod `src/shared/validations/*.validation.ts`;
  sumber otorisasi: policy yang dipanggil route (baca import route).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Inventaris route | `fd -t f route.ts src/app/api/v1 | sort` (atau `rg --files src/app/api/v1 -g 'route.ts'`) | 91 file |
| Guard | `node scripts/check-api-docs.mjs` | exit 0, "OK" |
| Docs lint | `git diff --check -- docs/api.md` | bersih |

## Scope

**In scope**:
- `docs/api.md` (rewrite konten, pertahankan struktur envelope di atas)
- Buat `scripts/check-api-docs.mjs` (guard drift, node murni tanpa dependency)
- `docs/README.md` TIDAK berubah (api.md sudah terindeks)

**Out of scope**:
- Source code, route, skema.
- GUIDE.md, README.md (ada plan/pembaruan terpisah di README index).
- Menjalankan server untuk mencoba endpoint (dokumentasi statis dari kode).

## Git workflow

Branch `docs/012-api-reference`; commit `docs(api): regenerasi referensi API dari route tree`, `chore(scripts): guard drift api.md`. Tidak push.

## Steps

### Step 1: Inventaris + tabel kerja

1. Enumerasi route files (command di atas). Untuk tiap file, catat: metode
   export (GET/POST/PATCH/DELETE), path dari lokasi file (folder `[id]` →
   `/{id}`), import policy (otorisasi), import skema Zod (parameter).
2. Simpan tabel kerja sementara (boleh di memori / file scratch di luar repo).
   Cross-check jumlahnya dengan audit: 91 file — bila beda banyak (>±5),
   lanjut saja (repo bergerak), angka aktual menang.

### Step 2: Tulis ulang docs/api.md

Struktur per grup resource (contoh gaya: seksi IKU existing):
- Judul grup + satu kalimat domain (Bahasa Indonesia).
- Tabel otorisasi ringkas (peran apa bisa apa — dari policy route; rujuk
  AGENTS.md "Aturan akses ringkas" untuk kalimat baku).
- Per endpoint: metode + path, tabel parameter (dari skema Zod: nama, tipe,
  wajib/opsional), contoh respons sukses 1 buah (dari bentuk `ok()`:
  `{ success: true, data: ... }`).
- Header dokumen: ganti klaim sesi menjadi tiga kategori auth:
  (a) cookie NextAuth web; (b) `Authorization: Bearer` mobile (login publik
  `POST /auth/login`, `GET /auth/me`); (c) `x-cron-secret` untuk
  `/api/v1/cron/*` (tanpa session). Sebutkan proxy gate: `/api/v1/*` butuh
  session KECUALI dua pengecualian itu.
- Endpoint cron: tandai internal.
- `upload` + `uploads/[...path]`: dokumentasikan batasan (allowlist, 10 MiB,
  kuota, nosniff/no-store) dari `src/shared/constants/upload.constants.ts`.

Jangan menyalin teks lama task-item/organizations — mereka tidak ada;
HAPUS. Semua nama entity memakai istilah domain Indonesia konsisten schema
(IKU, RK Ketua, RK Anggota, Kegiatan, Aktivitas, Siklus Penugasan, Bahan...).

### Step 3: Guard script

`scripts/check-api-docs.mjs`:
- Walk `src/app/api/v1` → set "METHOD /path" dari export + path file.
- Parse `docs/api.md` heading `### (GET|POST|PATCH|DELETE|PUT) /...` → set kedua.
- Bandingkan dua arah: route tanpa heading = FAIL (daftar), heading tanpa
  route = FAIL (daftar). exit 1 bila ada selisih; exit 0 print "OK".
- Node murni (`fs`, `path`), tanpa argumen.

**Verify**: `node scripts/check-api-docs.mjs` → `OK` (setelah docs lengkap).

### Step 4: Konsistensi manual spot-check

Ambil 5 route acak (mis. `notifications/read`, `penugasan-target/terima`,
`cron/deadline`, `bahan/fetch-metadata`, `aktivitas/[id]/lampiran`) — baca
route file dan cocokkan parameter/otorisasi dengan seksi docs. Perbaiki
selisih.

## Test plan

- Guard script = test otomatis docs. Spot-check manual Step 4.
- `git diff --check -- docs/api.md` bersih.

## Done criteria

- [ ] `node scripts/check-api-docs.mjs` exit 0 OK
- [ ] `rg -n "task-item|TaskItem|organizations|StatusTaskItem" docs/api.md` kosong
- [ ] Header auth menjelaskan cookie/bearer/cron + pengecualian
- [ ] Setiap grup route di inventaris punya seksi; 0 endpoint hilang (guard)
- [ ] `plans/README.md` diperbarui

## STOP conditions

- Route dengan auth khusus yang tidak masuk tiga kategori (bentuk baru) —
  dokumentasikan apa adanya + laporkan.
- docs/api.md ternyata dipakai generate sesuatu (cek `rg -n "api.md" scripts/ package.json`) — laporkan sebelum rewrite.

## Maintenance notes

- Jalankan `node scripts/check-api-docs.mjs` di review PR yang menambah/mengubah
  route (kandidat ditambahkan ke CI job quality nanti — keputusan terpisah).
- Detail field response boleh dangkal (bentuk `data` diringkas) — referensi
  tipe tetap `src/shared/validations` + entity `toJSON()`.
