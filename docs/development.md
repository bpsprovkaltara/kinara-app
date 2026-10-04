# Pengembangan — Kinara

## Prasyarat

Node 22, pnpm 12.6.0 dari packageManager WIP dan PostgreSQL 16 pada host. Verifikasi `node --version`, `pnpm --version`, `psql --version`, `pg_isready`. CI/Docker masih pin pnpm 10.30.0; jangan menimpa manifest/lock untuk menyelaraskannya pada tugas dokumentasi.

## Setup lokal

Prasyarat: Node 22, pnpm sesuai `packageManager` (12.6.0), PostgreSQL 16 host-local. Docker Compose repository hanya untuk staging/production. Jalankan dari root checkout; database `kinara` harus baru atau target dev yang telah disetujui.

```bash
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
openssl rand -base64 32
pg_isready -h localhost -p 5432
createdb kinara
# Isi DATABASE_URL ke kinara; AUTH_SECRET/NEXTAUTH_SECRET sama,
# AUTH_URL/NEXTAUTH_URL http://localhost:3000. Redis opsional.
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Buka http://localhost:3000. Seed demo dan akun ada di `prisma/seeds/demo-fixtures.ts`; gunakan hanya pada database lokal. Rincian database test ada pada bagian Testing di dokumen ini.


PostgreSQL macOS: `brew install postgresql@16`, `brew services start postgresql@16`; Windows memakai installer PostgreSQL 16 lalu buat DB lewat psql/pgAdmin. Pilih kredensial DB lokal sendiri, jangan menyalin credential produksi.

## Environment

Salin `.env.example`, isi credential lokal; jangan membaca/mencetak `.env` atau menyalinnya ke issue. `openssl rand -base64 32` membuat secret auth. Detail nama variabel dan kegunaan di [operations](operations.md). Untuk test salin `.env.test.example` menjadi `.env.test`, isi DATABASE_URL ke kinara_test dan auth secret test.

## Scripts

Seluruh scripts dari package.json working tree; perintah di bawah bukan izin menjalankan mutasi:

| Perintah | Script verbatim | Penggunaan |
|---|---|---|
| `pnpm dev` | `next dev` | Perintah aplikasi/tooling. |
| `pnpm build` | `next build` | Perintah aplikasi/tooling. |
| `pnpm start` | `next start` | Perintah aplikasi/tooling. |
| `pnpm lint` | `eslint src` | Perintah aplikasi/tooling. |
| `pnpm db:generate` | `prisma generate` | Perintah aplikasi/tooling. |
| `pnpm db:push` | `prisma db push` | Mutasi database; verifikasi target dan otorisasi sebelum menjalankan. |
| `pnpm db:migrate` | `prisma migrate dev` | Mutasi database; verifikasi target dan otorisasi sebelum menjalankan. |
| `pnpm db:migrate:deploy` | `prisma migrate deploy` | Mutasi database; verifikasi target dan otorisasi sebelum menjalankan. |
| `pnpm db:seed` | `tsx prisma/seed.ts` | Mutasi database; verifikasi target dan otorisasi sebelum menjalankan. |
| `pnpm db:studio` | `prisma studio` | Perintah aplikasi/tooling. |
| `pnpm db:fix-deleted-anggota` | `tsx scripts/fix-deleted-anggota.ts` | Mutasi database; verifikasi target dan otorisasi sebelum menjalankan. |
| `pnpm push:test` | `tsx scripts/send-test-push.ts` | Mutasi database; verifikasi target dan otorisasi sebelum menjalankan. |
| `pnpm test:setup` | `bash scripts/test-setup.sh` | Pengujian sesuai suite/config yang disebut. |
| `pnpm test` | `vitest run` | Pengujian sesuai suite/config yang disebut. |
| `pnpm test:watch` | `vitest` | Pengujian sesuai suite/config yang disebut. |
| `pnpm test:unit` | `vitest run --config vitest.unit.config.ts` | Pengujian sesuai suite/config yang disebut. |
| `pnpm test:ui` | `vitest --ui` | Pengujian sesuai suite/config yang disebut. |
| `pnpm test:coverage` | `vitest run --coverage` | Pengujian sesuai suite/config yang disebut. |
| `pnpm test:coverage:menara` | `vitest run --coverage --config vitest.menara-coverage.config.ts` | Pengujian sesuai suite/config yang disebut. |
| `pnpm test:e2e:menara` | `playwright test tests/e2e/menara-pegawai.spec.ts --project=chromium` | Pengujian sesuai suite/config yang disebut. |
| `pnpm type-check` | `tsc --noEmit` | Perintah aplikasi/tooling. |
| `pnpm docs:annotate` | `node scripts/annotate-source-docs.mjs` | Generator source; jangan jalankan pada pekerjaan dokumentasi saja. |
| `pnpm docs:annotate:exports` | `node scripts/annotate-export-jsdoc.mjs` | Generator source; jangan jalankan pada pekerjaan dokumentasi saja. |
| `pnpm db:reset` | `prisma migrate reset` | Mutasi database; verifikasi target dan otorisasi sebelum menjalankan. |

## Branching dan commit

| Branch | Tujuan |
|---|---|
| `main` | Production-ready, protected — tidak pernah commit langsung |
| `feat/<desc>` | Fitur/modul domain baru |
| `fix/<short-description>` | Bug fix |
| `refactor/<short-description>` | Restrukturisasi tanpa perubahan perilaku |
| `chore/<short-description>` | Tooling, dependency, config |
| `docs/<short-description>` | Dokumentasi saja |

Branch dari `main`, hapus setelah merge. Commit: `<type>(<scope>): <subject>`
— type: `feat|fix|refactor|chore|docs|test|style|perf`; scope = domain/lapisan
(`iku`, `tim`, `auth`, `db`); subject lowercase imperatif, maks 72 karakter.

## Alur menambah fitur

1. Tentukan entity/invariant, acceptance criteria, serta test gagal untuk bug/fitur.
2. Bila schema berubah, siapkan migration ter-review dan generate client pada database dev terverifikasi.
3. Entity → repository interface/DTO → use case → validasi Zod → Prisma repository.
4. Rakit lewat application/composition; policy mengendalikan akses resource/Actor, bukan UI.
5. Boundary HTTP tipis menjaga auth, parsing dan envelope; tambah hook/form/UI sesuai kontrak server.
6. Uji positive/negative path, rollback/idempotensi bila atomik/integrasi; perbarui API/database/design bila kontrak berubah.

Kinara: mutasi web lewat Route V2 dan router.refresh; data awal server langsung composition/unwrap. Tambah access-domain-policy jika traversal hierarki diperlukan.

## Konvensi kode

Istilah UI/domain Indonesia, identifier teknis Inggris; entity immutable dan update mengembalikan instance baru. Expected failure Result, exception terpetakan boundary. Alias `@/*` → `src/*`; Prisma hanya infrastructure/composition. Gunakan library/komponen incumbent dan jangan impor UI kit. Timestamp createdAt/updatedAt/deletedAt; tabel snake_case, sortOrder default 65535, soft-delete partial uniqueness. Komentar/JSDoc berbahasa Indonesia mengikuti [code-documentation](code-documentation.md); generator annotate tidak wajib dijalankan untuk pembaruan docs.

## Testing

`pnpm test` = vitest run satu kali; watch adalah `pnpm test:watch`. `pnpm test:unit` tidak membutuhkan DB; unit file terarah dengan `pnpm test:unit -- tests/unit/<area>/<file>.test.ts`. Suite penuh memakai kinara_test (`tests/setup.ts`, `tests/global-setup.ts`, node, forks singleFork). `pnpm test:setup` menyiapkan DB test; jangan gunakan DB dev. Coverage V8 threshold global 80% pada empat metrik dengan exclude config, bukan gate setiap file. `pnpm test:e2e:menara` Chromium memakai scripts/e2e-menara-server.sh yang memvalidasi localhost dan DB kinara_test serta menjalankan seed; E2E_BASE_URL membypass startup otomatis. Uji authz, concurrency/rollback, idempotensi, failure integration dan upload negative path.

## Debugging

Client Prisma/tipenya stale: `pnpm db:generate` setelah perubahan schema. DATABASE_URL hilang: cek keberadaan file environment dan cwd, jangan output nilainya. Unique conflict: cek constraint aktif dan data duplikat pada DB target; jangan menghapus data untuk menyembunyikan bug. Migration drift: baca status/migration SQL, backup dan identifikasi baseline; jangan otomatis force-reset. Port terpakai: identifikasi proses dengan lsof, hentikan hanya proses dev yang dimiliki. Debug auth memakai log yang diminimalkan tanpa session/credential pribadi.

Redis unavailable harus BYPASS, bukan API down. Browser Menara gagal startup bila DATABASE_URL bukan kinara_test lokal.

## Kontribusi

Review working tree sebelum/sesudah; jangan reset WIP. Sertakan bukti test sesuai matriks AGENTS dan diff-check; untuk docs saja cukup source/heading/link/checksum. Perubahan schema sertakan migration dan regenerate client; jangan commit generated output bila gitignored. PR menjelaskan perubahan, verifikasi nyata, batas dan risiko; review dependency rule, authz dan negative path. Konvensi incumbent mengharuskan minimal satu approval review dan branch cleanup setelah merge. Baca workflow workspace dan claim lintas-harness sebelum edit.
