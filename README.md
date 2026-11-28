# Kinara — Sistem Manajemen Kinerja ASN

Kinara adalah aplikasi web pengelolaan kinerja pegawai (SKP — Sasaran Kinerja
Pegawai) untuk ASN di lingkungan BPS. Aplikasi ini menurunkan rencana kinerja
secara berjenjang, dari indikator organisasi sampai aktivitas harian tiap
pegawai, lengkap dengan siklus penugasan periodik, laporan bulanan, bukti
pendukung, dan notifikasi.

## Fitur

- **Hierarki kinerja berjenjang**: IKU → Tim → RK Ketua → Proyek → Kegiatan /
  RK Anggota → Aktivitas.
- **Manajemen tim** dengan peran ketua dan anggota (many-to-many).
- **Aktivitas multi-tampilan**: tabel, Kanban, Gantt, dan kalender.
- **Siklus penugasan periodik** (mingguan/bulanan) dengan rilis terjadwal,
  penutupan, dan penilaian otomatis lewat cron.
- **Laporan bulanan** per pegawai, siap cetak.
- **Lampiran bukti aktivitas** dengan alur pengajuan, review, dan verifikasi.
- **RBAC lima peran**: PPK, Admin HR, Atasan, Pegawai, Auditor. Otorisasi
  ditegakkan per request lewat policy, bukan sekadar penyembunyian UI.
- **Autentikasi ganda**: session cookie NextAuth untuk web, bearer JWT untuk
  klien mobile [Kinara Mobile](../../02-dormant/kinara-mobile).
- **Notifikasi** tersimpan di database untuk web, plus push FCM ke Android.
- **Integrasi eksternal**: Menara (sinkronisasi pegawai, read-only) dan KIPAPP
  (impor tim matriks dan proyek).
- **Audit trail** pada seluruh entitas dan soft delete menyeluruh.

## Teknologi

| Lapisan | Teknologi |
|---|---|
| Framework | Next.js 16.2 (App Router, Cache Components) + React 19.2 |
| Bahasa | TypeScript 5.7, `strict: true` |
| Basis data | PostgreSQL 16 + Prisma 6.19 (UUID PK) |
| Cache | Redis 7 via `ioredis` — **aktif dipakai** lewat `cacheAside()` |
| Auth | NextAuth v5 beta (JWT, Credentials) + bearer JWT mobile, bcryptjs |
| Push | `firebase-admin` (FCM) |
| UI | Tailwind CSS 3 + shadcn/ui (Radix UI), lucide-react, Geist |
| Data | TanStack React Query v5, TanStack Table v8 |
| Grafik / DnD | Recharts 3, dnd-kit |
| Form | React Hook Form v7 + Zod 3 |
| Uji | Vitest 3 + coverage v8, Playwright 1.61 (E2E) |
| Paket | bun 1.3.14 (lokal dan CI) |
| Runtime | Node.js 24 (`.node-version`) |

### Arsitektur

Clean Architecture dengan dependency mengalir ke dalam:
**App → Interface Adapters / Application → Core**. Lapisan `core/` tidak pernah
mengimpor Next.js, Prisma, atau modul infrastruktur; perangkaian port ke adapter
konkret hanya terjadi di composition root.

Endpoint baru mengikuti pola Route V2 — boundary tipis dengan urutan tetap:

```text
HTTP → withErrorMapping() → auth() / isValidCronSecret()
     → parse + validasi Zod → policy → composition root → use case
     → unwrap() → ok() / created() / noContent()
```

Route tidak boleh berisi try/catch berulang, instansiasi repository langsung,
atau logika bisnis. Kegagalan terduga dikembalikan sebagai `Result` dari core,
bukan di-throw.

## Prasyarat

- Node.js 24 (`.node-version`) dan bun 1.3.14.
- PostgreSQL 16 terpasang di host (pengembangan **dan** pengujian).
- Redis 7 (opsional saat dev — tanpa `REDIS_URL` aplikasi tetap jalan lewat
  jalur `BYPASS`).

> `docker-compose.yml` **hanya** untuk produksi/staging (profile `production`).
> Jangan dipakai untuk pengembangan atau pengujian.

## Mulai cepat

```bash
# 1. Pasang dependency
bun install

# 2. Salin environment dan isi nilainya
cp .env.example .env

# 3. Pastikan PostgreSQL 16 jalan, lalu buat database
pg_isready -h localhost -p 5432
createdb kinara

# 4. Siapkan skema dan data contoh
bun run db:generate
bun run db:migrate
bun run db:seed

# 5. Jalankan dev server
bun run dev
```

Buka [http://localhost:3000](http://localhost:3000).

### Akun seed

| Peran | Email | Password |
|---|---|---|
| PPK (admin) | `admin@kinara.dev` | `admin123` |
| Ketua tim ke-N | `ketua<N>@kinara.dev` | `ketua<N>` |
| Anggota ke-N | `anggota<N>@kinara.dev` | `anggota<N>` |
| Akun uji per role | `<role>@test.local` (mis. `ppk@test.local`) | `Test1234!` |

Daftar akun uji dan aksesnya ada di [docs/testing.md](docs/testing.md#akun-uji).

Seed juga mengisi unit kerja BPS Kalimantan Utara, wilayah Kaltara, jabatan
KIPAPP, kategori pekerjaan, periode, serta rantai IKU → RK Ketua → Proyek →
Kegiatan/RK Anggota → Aktivitas.

## Variabel lingkungan

Salin `.env.example` → `.env`. Untuk pengujian, `.env.test.example` → `.env.test`.

| Variabel | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | ya | Koneksi PostgreSQL |
| `AUTH_SECRET` / `NEXTAUTH_SECRET` | ya | Kunci penandatangan JWT, minimal 32 byte. Kedua variabel harus bernilai sama |
| `AUTH_URL` / `NEXTAUTH_URL` | ya | URL kanonis aplikasi, mis. `http://localhost:3000` |
| `NEXT_PUBLIC_APP_URL` | tidak | URL publik untuk sisi klien |
| `REDIS_URL` | tidak | Koneksi Redis. Tanpa ini cache di-bypass, aplikasi tetap berfungsi |
| `UPLOAD_DIR` | ya | Direktori berkas unggahan. Di produksi wajib menunjuk persistent mount |
| `UPLOAD_QUOTA_BYTES` | tidak | Kuota unggahan per pegawai |
| `CRON_SECRET` | ya | Nilai header `x-cron-secret`. Kosong berarti seluruh route cron menolak (fail-closed) |
| `MENARA_BASE_URL` / `MENARA_API_KEY` | tidak | Integrasi Menara |
| `MENARA_READ_ONLY` | tidak | Aktif hanya bila nilainya persis `"true"` |
| `FIREBASE_SERVICE_ACCOUNT` | tidak | Service account FCM (base64). Tanpa ini push memakai fallback no-op |
| `PUSH_TEST_ENABLED` / `PUSH_TEST_PEGAWAI_ID` | tidak | Pengaman skrip uji push |
| `API_PROFILE` | tidak | Profil telemetry API |

Secret backend (`MENARA_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`, `CRON_SECRET`)
**tidak boleh** diberi prefix `NEXT_PUBLIC_`.

## Perintah

| Perintah | Kegunaan |
|---|---|
| `bun run dev` | Dev server pada port 3000 |
| `bun run build` / `bun run start` | Build dan jalankan versi produksi |
| `bun run lint` | ESLint pada `src` |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run test` | Vitest — unit + integrasi (butuh PostgreSQL) |
| `bun run test:unit` | Vitest tanpa database |
| `bun run test:watch` / `bun run test:ui` | Mode watch dan UI |
| `bun run test:coverage` | Coverage v8, threshold global 80% |
| `bun run test:setup` | Siapkan `.env.test`, dependency, dan Prisma client |
| `bun run test:e2e` | Playwright headless: login, matriks role, alur Menara ([testing](docs/testing.md#e2e)) |
| `bun run test:e2e:menara` | Playwright, alur pegawai Menara saja |
| `bun run db:generate` | Regenerasi Prisma client — **wajib setelah tiap ubah skema** |
| `bun run db:migrate` | `prisma migrate dev` |
| `bun run db:migrate:deploy` | `prisma migrate deploy` (CI/produksi) |
| `bun run db:push` | Push skema tanpa berkas migrasi (dev saja) |
| `bun run db:seed` | Isi data contoh |
| `bun run db:studio` | Prisma Studio pada port 5555 |
| `bun run db:reset` | **DESTRUKTIF** — reset seluruh database |
| `bun run push:test` | Kirim push uji (butuh `PUSH_TEST_ENABLED=true`) |
| `bun run docs:annotate` | Anotasi dokumentasi kode |

## Struktur repository

```text
kinara/
├── prisma/
│   ├── schema.prisma          # Kontrak data — source of truth
│   ├── migrations/            # Riwayat migrasi
│   ├── seed.ts + seeds/       # Data contoh
├── src/
│   ├── core/                  # Domain murni — tanpa dependensi eksternal
│   │   ├── entities/          # Model immutable
│   │   ├── repositories/      # Interface + DTO + filter type
│   │   ├── use-cases/         # Satu class per operasi, mengembalikan Result
│   │   └── errors/
│   ├── application/           # composition/ (DI), policies/, services/
│   ├── interface-adapters/    # http/: api-response, map-error-to-http,
│   │                          #        with-error-mapping, telemetry, cron-auth
│   ├── infrastructure/        # database/ (Prisma), auth/, cache/, menara/,
│   │                          # notifications/, uploads/
│   ├── app/                   # App Router: (auth)/, (dashboard)/, api/v1/
│   ├── presentation/          # components/ + hooks React Query
│   ├── shared/                # validations/ (Zod), lib/, utils/, constants/
│   ├── shared-kernel/         # result.ts — Result, ok, err, isOk, isErr
│   └── types/                 # Augmentasi tipe (next-auth.d.ts)
├── tests/                     # unit/, api/, integration/, e2e/, fixtures/, mocks/
├── docs/                      # Dokumentasi lanjutan + decisions/ (ADR)
├── scripts/                   # Skrip utilitas dan pemeliharaan
├── docker-compose.yml         # PostgreSQL 16 + Redis 7 — produksi/staging saja
└── Dockerfile                 # Image produksi multi-stage (node:22-alpine)
```

Alias path: `@/*` → `src/*`, plus `@/core/*`, `@/infrastructure/*`,
`@/presentation/*`, `@/shared/*`.

## API

Base path `/api/v1/`. Respons sukses:

```json
{ "success": true, "data": [] }
```

Respons gagal:

```json
{ "error": "Validation failed", "code": "VALIDATION_ERROR", "details": [] }
```

| `AppError.code` | HTTP |
|---|---|
| `VALIDATION_ERROR` | 400 |
| `AUTHORIZATION_ERROR` | 403 |
| `NOT_FOUND` | 404 |
| `CONFLICT` | 409 |
| `APPLICATION_ERROR` dan non-`AppError` | 500 |

Daftar endpoint lengkap ada di [docs/api.md](./docs/api.md).

## Pengujian

```bash
bun run test:setup          # sekali: .env.test, dependency, Prisma client
bun run test:unit           # cepat, tanpa DB
bun run test                # unit + integrasi
bun run test:coverage       # threshold global 80%
```

Uji integrasi **wajib** memakai DB uji per worktree `kinara_<slug>_test` yang
dibuat otomatis dari `TEST_DATABASE_URL` — lihat [docs/testing.md](docs/testing.md).

| Perubahan | Verifikasi minimum |
|---|---|
| Dokumentasi saja | `git diff --check` + cek path/perintah |
| Core / use case / policy | `bun run test:unit -- tests/unit/<area>/<test>.test.ts` |
| Route / auth / cron | Unit boundary terkait + uji API relevan |
| Repository / skema / integrasi | `bun run test:setup`, lalu uji integrasi terarah |
| Menara | Unit service/repository/contract; `bun run test:e2e:menara` bila alur UI berubah |
| Upload / mobile / notifikasi | Unit security/service + integrasi; tanpa mengirim push nyata |
| Perubahan luas | `bun run typecheck`, `bun run lint`, `bun run test`, `bun run test:coverage` |

Mulai dari uji tersempit lalu perluas sesuai risiko. Perilaku baru butuh jalur
positif **dan** negatif.

CI (`.github/workflows/ci.yml`, Node 24 dari `.node-version`, bun 1.3.14): job
`security` (`bun audit`, Gitleaks, zizmor), `quality` (`bun install --frozen-lockfile`
→ typecheck → lint → `prisma migrate deploy` → coverage → build dan smoke image) dan
`e2e` (Playwright). Satu lockfile, `bun.lock`. Detail di [testing](docs/testing.md#ci).

## Keamanan

- Jangan pernah commit secret — Gitleaks berjalan di setiap push dan PR.
- Endpoint cron fail-closed lewat `isValidCronSecret()`; middleware saja tidak
  cukup.
- Unggahan hanya masuk lewat `POST /api/v1/upload` dan hanya disajikan lewat
  `/api/v1/uploads/[...path]`. Nama, ekstensi, dan MIME dari klien tidak
  dipercaya: ada allowlist, batas 10 MiB, dan verifikasi signature berkas.
- Path tersimpan bersifat opaque, terkurung di `UPLOAD_DIR`, terikat `pegawaiId`,
  dibatasi kuota, dan tercatat sebagai `StagedUpload`. Claim bersifat single-use.
- Bearer token selalu menang atas cookie; bearer tidak valid **tidak** boleh
  jatuh kembali ke cookie.
- Password di-hash bcrypt. Otorisasi dicek per request lewat policy.

Pelaporan kerentanan: [SECURITY.md](./SECURITY.md).

## Deployment

Image produksi dibangun dari `Dockerfile` dan dideploy lewat Coolify. `UPLOAD_DIR`
wajib menunjuk persistent mount. Prosedur lengkap dan rollback ada di
[docs/deployment.md](./docs/deployment.md) dan
[docs/deployment-coolify.md](./docs/deployment-coolify.md).

## Dokumentasi

| Berkas | Isi |
|---|---|
| [GUIDE.md](./GUIDE.md) | Setup lokal, perintah, pengujian, alur QA manual |
| [CLAUDE.md](./CLAUDE.md) / [AGENTS.md](./AGENTS.md) | Konvensi arsitektur, invariant, Definition of Done |
| [docs/architecture.md](./docs/ARCHITECTURE.md) | Desain sistem, diagram C4, aliran data, keputusan |
| [docs/api.md](./docs/api.md) | Seluruh endpoint beserta skema dan contoh |
| [docs/database.md](./docs/database.md) | ERD, deskripsi tabel, strategi index |
| [docs/development.md](./docs/development.md) | Setup lanjutan, debugging, masalah umum |
| [docs/deployment.md](./docs/deployment.md) | Environment, prosedur deploy dan rollback |
| [docs/runbook.md](./docs/runbook.md) | Playbook insiden, monitoring, eskalasi |
| [docs/CODE_DOCUMENTATION.md](./docs/CODE_DOCUMENTATION.md) | Standar dokumentasi in-code |
| [docs/decisions/](./docs/decisions/) | ADR — keputusan arsitektur |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Branching, konvensi commit, proses PR |
| [SECURITY.md](./SECURITY.md) | Pelaporan kerentanan, versi yang didukung |

Knowledge graph kode tersedia di `graphify-out/GRAPH_REPORT.md`.

## Kontribusi

Baca [CONTRIBUTING.md](./CONTRIBUTING.md) lebih dulu. Ringkasnya:

- Conventional Commits berbahasa Indonesia.
- Perbaikan bug dimulai dari uji gagal yang reproducible di `tests/`.
- Ubah hanya berkas dan baris yang dibutuhkan; refactor tak berkaitan dilaporkan
  terpisah.
- Perubahan skema wajib punya migrasi yang direview dan `bun run db:generate`.
- Komentar dan JSDoc berbahasa Indonesia, identifier teknis berbahasa Inggris.
- Perbarui `GUIDE.md` bila perintah atau setup berubah, dan
  `docs/ARCHITECTURE.md` bila pola lintas layer berubah.

## Lisensi

Privat — penggunaan internal BPS Provinsi Kalimantan Utara. Tidak ada lisensi
publik yang diberikan.
