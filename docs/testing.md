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

## Redis

Test tidak memakai Redis. Tanpa `REDIS_URL`, `cacheAside()` berjalan `BYPASS`, dan test dashboard/search memastikan API tetap melayani.
