# Testing

Standar workspace ada di `TESTING.md` (§2–§5). Dokumen ini mencatat penerapannya di kinara.

## Database uji

`bun run test` menjalankan seluruh Vitest. `tests/global-setup.ts` menyiapkan DB integrasi sekali per run lewat `tests/utils/test-db.ts`:

| Database | Nama |
|---|---|
| Templat | `kinara_<slug>_tmpl_test` |
| Run | `kinara_<slug>_test` |

- Slug `main` di checkout utama, `snake(basename)` di worktree; `TEST_DB_SLUG` menimpanya.
- Nama harus cocok `^[a-z0-9_]+_test$` sebelum query pertama dikirim. `deleteAllTestData` memakai pola yang sama.
- Templat dibangun ulang dengan `prisma migrate deploy` hanya bila hash `prisma/migrations` berubah (disimpan sebagai komentar DB). DB run dibuat ulang setiap run dengan `CREATE DATABASE ... TEMPLATE`.
- `TEST_DATABASE_URL` menunjuk server lokal saja, tanpa nama DB dan tanpa `?host=`. `DATABASE_URL` aplikasi tidak pernah dipakai; `tests/setup.ts` mengisinya dengan URL DB run dari global setup.
- Tanpa `TEST_DATABASE_URL`, `bun run test` gagal dengan pesan jelas. `bun run test:unit` (`tests/unit/`) tidak butuh DB.

```bash
cp .env.test.example .env.test   # isi user dan sandi server lokal
bun run test
```

Helper hanya membaca variabel `TEST_*` dari `.env.test`. Worktree tanpa `.env.test` memakai milik checkout utama. CI memakai `postgres:16-alpine` dan `TEST_DATABASE_URL` tanpa nama DB, sehingga run CI memakai `kinara_main_test`.

Jalankan Vitest lewat `bun run test` atau `bun --bun vitest`: hashing memakai `Bun.password`, yang tidak ada bila Vitest jalan di Node.

## Akun uji

`prisma/seeds/test-accounts.ts` adalah sumber tunggal akun uji untuk seed dev (`bun run db:seed`), seed test (`tests/global-setup.ts`), dan E2E. Semua akun memakai sandi `TEST_PASSWORD` (default `Test1234!`, bukan rahasia), nama `Uji <Role>`, dan NIP palsu `190001012000011<urutan>`.

| Role | Akun | Unit | Akses utama |
|---|---|---|---|
| PPK | `ppk@test.local` | Unit Uji A | dashboard PPK; kelola pegawai, IKU, tim, integrasi |
| ADMIN_HR | `admin_hr@test.local` | Unit Uji A | kelola pegawai dan mapping integrasi seperti PPK; dashboard umum |
| ATASAN | `atasan@test.local` | Unit Uji A | dashboard atasan; baca IKU dan pegawai; atasan langsung `pegawai` |
| PEGAWAI | `pegawai@test.local` | Unit Uji A | dashboard pegawai; aktivitas sendiri; ditolak kelola pegawai |
| AUDITOR | `auditor@test.local` | Unit Uji A | dashboard auditor (baca saja) |
| — | `nonaktif@test.local` | Unit Uji A | login ditolak (user nonaktif, pegawai `NON_AKTIF`) |
| — | `tanpaunit@test.local` | — | login ditolak (tanpa data pegawai, jadi tanpa unit) |
| PEGAWAI | `pegawai2@test.local` | Unit Uji B | isolasi unit: tidak melihat data Unit Uji A |

Ketua tim bukan role: kinara menandainya lewat `AnggotaTim.isKetua`. Seed dev juga tetap membuat dataset demo `*@kinara.dev` (README).

Seed menolak berjalan bila `NODE_ENV=production` atau nama DB bukan `kinara`, `*_dev`, atau `*_test` (`prisma/seeds/seed-guard.ts`). Menjalankannya berulang tidak membuat duplikat.

## Kategori skenario

Kategori TESTING.md §7 yang dipakai kinara:

1. autentikasi dan sesi: login tiap akun role, `nonaktif` dan `tanpaunit` ditolak (`tests/integration/seed/test-accounts.test.ts`);
2. matriks akses role, termasuk kasus ditolak;
3. alur utama per entitas (IKU → RK Ketua → Proyek → Kegiatan/RK Anggota → Aktivitas);
4. validasi dan kasus tepi;
5. transisi status dan persetujuan (usulan aktivitas, lampiran, revisi IKU);
6. kontrak integrasi (KIPAPP, Menara);
7. job latar (cron penugasan, notifikasi deadline);
10. isolasi data antar-unit (`pegawai2` di Unit Uji B).

## Redis

Test tidak memakai Redis. Tanpa `REDIS_URL`, `cacheAside()` berjalan `BYPASS`, dan test dashboard/search memastikan API tetap melayani.
