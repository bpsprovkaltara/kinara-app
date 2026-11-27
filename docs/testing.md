# Testing

Standar workspace ada di `TESTING.md` (§2–§5b). Dokumen ini mencatat penerapannya di kinara.

## Lane dan perintah

Lane kinara: server-bun, e2e, docker (`TESTING.md` §2a). Kode server dites di Bun (`bun --bun vitest`); Playwright berjalan di Node 24 (`.node-version`).

| Tier | Perintah | Isi |
|---|---|---|
| Cepat, tanpa service | `bun run check` | lint + typecheck + `test:unit` |
| Unit | `bun run test:unit` | project Vitest `unit`: `tests/unit/**`; tanpa DB/Redis/jaringan |
| Integrasi | `bun run test:integration` | project `integration`: `tests/integration/**` dan `tests/api/**` terhadap DB uji worktree, berurutan (satu DB run) |
| Keduanya | `bun run test` | unit + integrasi |
| Gate CI | `bun run test:coverage` | unit + integrasi dengan threshold coverage |
| E2E | `bun run test:e2e` | Playwright: login, matriks role + axe, UI Menara |
| E2E Menara | `bun run test:e2e:menara` | alias `test:e2e` yang difilter ke `tests/e2e/menara-pegawai.spec.ts` |
| E2E baseline tangkapan layar | `bun run test:e2e:baseline` | project Playwright `visual-baseline` saja; dijalankan sengaja, bukan rutin — lihat §E2E |

Satu config (`vitest.config.ts`) memuat kedua project, jadi coverage keduanya tergabung. Test di `tests/unit/` tidak boleh memakai DB: project `unit` tidak punya globalSetup, sehingga `DATABASE_URL` tidak pernah diisi.

## Coverage

Provider istanbul (V8 butuh `node:inspector`, tidak ada di Bun). `include` mencakup seluruh `src/` dan `proxy.ts`; exclude hanya client Prisma hasil generate dan berkas `*.d.ts` (`vitest.config.ts`, alasan per baris).

Threshold global = floor baseline, hanya boleh naik, target 80. Selisihnya dari 80 berasal dari kode browser yang belum punya lane: `src/presentation/` (18/3354 lines) dan halaman/layout `.tsx` di `src/app/` (0/1414 lines). Pembanding like-for-like di Vitest 4 dengan daftar exclude lama (tanpa `include`): lines 90,36 / functions 88,46 / branches 81,27 / statements 88,06 — di atas 80 seperti di Vitest 3.

| Metrik | Baseline | Threshold | Diukur | Tindak lanjut |
|---|---|---|---|---|
| lines | 53,45% | 53 | 2026-11-04 | menuju 80% lewat lane browser, bpsprovkaltara/kinara-app#43 |
| functions | 42,99% | 42 | 2026-11-04 | #43 |
| branches | 44,34% | 44 | 2026-11-04 | #43 |
| statements | 52,39% | 52 | 2026-11-04 | #43 |

Dua gate 80% (lines/functions/branches/statements) tetap berlaku:

- kode server: `src/{core,application,infrastructure,interface-adapters,shared,shared-kernel}/**` dan `src/app/api/**` (terukur 88,96 / 87,14 / 80,31 / 86,66);
- integrasi Menara (dulu `vitest.menara-coverage.config.ts`): `menara-sync-service.ts`, `menara-client.ts`, `menara-feature.ts`, `menara-sync.validation.ts`. Kini dihitung dari seluruh suite; angkanya sama dengan config lama.

Gate 80% ketiga (issue #58 AC4) khusus berkas "sync tim": `team-membership-writer.ts`
(pintu tulis tunggal keanggotaan tim) dan seluruh `src/application/services/sync-api/*.ts`
(feed changes/snapshot, writer, backfill) — agregat sendiri dengan alasan yang sama dengan
gate Menara: file-file ini kecil dan bisa tersembunyi di balik agregat kode server yang jauh
lebih besar.

## Aturan lint test

`eslint.config.mjs` (blok `test/*`) menegakkan `TESTING.md` §5b sebagai error: `@vitest/eslint-plugin` di `tests/` (kecuali `tests/e2e/`), `eslint-plugin-playwright` di `tests/e2e/`, dan `require-description` dari `@eslint-community/eslint-plugin-eslint-comments` di keduanya. Helper `expect*`/`assert*` dihitung sebagai assertion; `expect(nilai, pesan)` diizinkan. Untuk `Result`, pakai `assertOk`/`assertErr` dari `tests/utils/result-assertions.ts`, bukan `if (result.ok) expect(...)`.

## Database uji

`tests/global-setup.ts` (globalSetup project `integration`) menyiapkan DB integrasi sekali per run lewat `tests/utils/test-db.ts`:

| Database | Nama |
|---|---|
| Templat | `kinara_<slug>_tmpl_test` |
| Run | `kinara_<slug>_test` |

- Slug `main` di checkout utama, `snake(basename)` di worktree; `TEST_DB_SLUG` menimpanya.
- Nama harus cocok `^[a-z0-9_]+_test$` sebelum query pertama dikirim. `deleteAllTestData` memakai pola yang sama.
- Templat dibangun ulang dengan `prisma migrate deploy` hanya bila hash `prisma/migrations` berubah (disimpan sebagai komentar DB). DB run dibuat ulang setiap run dengan `CREATE DATABASE ... TEMPLATE`.
- `TEST_DATABASE_URL` menunjuk server lokal saja, tanpa nama DB dan tanpa `?host=`. `DATABASE_URL` aplikasi tidak pernah dipakai; `tests/setup.ts` mengisinya dengan URL DB run dari global setup.
- Tanpa `TEST_DATABASE_URL`, `bun run test:integration` gagal dengan pesan jelas. `bun run test:unit` tidak butuh DB.

```bash
cp .env.test.example .env.test   # isi user dan sandi server lokal
bun run test
```

Helper hanya membaca variabel `TEST_*` dari `.env.test`. Worktree tanpa `.env.test` memakai milik checkout utama. CI memakai `postgres:16-alpine` dan `TEST_DATABASE_URL` tanpa nama DB, sehingga run CI memakai `kinara_main_test`. Semua job CI berjalan di runner organisasi bersama `[self-hosted, bps6500]`: service postgres dipetakan ke port host dinamis khusus loopback (`127.0.0.1::5432/tcp`, dibaca dari `job.services.postgres.ports['5432']`, bukan `5432` host; langkah awal tiap job memeriksa `HostIp` via `docker inspect`), container smoke dan E2E hanya dipetakan ke `127.0.0.1::3000` (dan `scripts/e2e-server.sh` lokal hanya mendengarkan `127.0.0.1`), container/image CI bernama `kinara-ci-…-<run_id>-<attempt>` dan hanya resource itu yang dibersihkan, alat tambahan dipasang ke `RUNNER_TEMP` tanpa sudo, Bun (`setup-bun` memakai `os.homedir()`, bukan `BUN_INSTALL`) dipasang ke `$RUNNER_TEMP/bun-home` dengan `HOME` hanya pada step itu plus `BUN_INSTALL` ke direktori yang sama sehingga `~/.bun` akun bersama tidak disentuh, `TMPDIR` (tempat `bunx` menaruh executable sementara, terpisah dari `BUN_INSTALL`) diarahkan ke `$RUNNER_TEMP/bun-tmp-<run_id>-<attempt>-<job>` yang dibuat eksklusif (0700, gagal bila sudah ada, tanpa penghapusan) sebelum `setup-bun`, dan `ci.yml` ditegakkan oleh `tests/unit/ci/workflow-runner-policy.test.ts`.

Jalankan Vitest lewat script di atas atau `bun --bun vitest`: adapter `BunPasswordHasher` memakai `Bun.password`, yang tidak ada bila Vitest jalan di Node. `Bun.*` hanya dipakai di adapter itu (`src/infrastructure/auth/`), di belakang port `PasswordHasher` (`src/core/ports/`); test core memakai port, adapter diuji terhadap `Bun.password` asli termasuk fixture hash bcryptjs lama (`tests/unit/infrastructure/bun-password-hasher.test.ts`).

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

## E2E

`bun run test:e2e` menjalankan Playwright dengan Chromium headless (default; mode headed hanya bila diminta). Butuh `TEST_DATABASE_URL` yang sama dengan Vitest.

- `playwright.config.ts` memilih port bebas lalu menjalankan `scripts/e2e-server.sh` dengan `reuseExistingServer: false`, jadi E2E tidak pernah menguji server worktree lain. `E2E_BASE_URL` melewati server bawaan.
- `scripts/e2e-server.sh` menyiapkan `kinara_<slug>_e2e_test` dari templat uji yang sama (`scripts/e2e-prepare-db.ts`), menjalankan `db:seed`, lalu `next dev`. Redis dan Menara dimatikan; secret auth bernilai uji.
- Project `setup` (`tests/e2e/auth.setup.ts`) login sekali per role lewat form dan menyimpan `.auth/<role>.json` (di-gitignore). Spec lain memakai storageState itu.
- `tests/e2e/login.spec.ts` satu-satunya spec yang menguji form login: akun aktif masuk, sandi salah, `nonaktif` dan `tanpaunit` ditolak, dashboard tanpa sesi dialihkan.
- `tests/e2e/role-matrix.spec.ts`: tiap role membuka dashboard-nya, melihat menu miliknya, lolos scan axe, dan mendapat 403 untuk satu halaman/API role lain (matriks di `tests/e2e/roles.ts`). PPK tidak punya kasus ditolak karena role tertinggi.
- Axe (`tests/e2e/accessibility.ts`): tag WCAG 2.0/2.1/2.2 A dan AA; pelanggaran serious/critical menggagalkan test. Aturan yang dikenal gagal hanya dimatikan per aturan di `DISABLED_RULES`, dengan tautan issue: `color-contrast`, `button-name`, dan `scrollable-region-focusable` dimatikan sementara karena pelanggaran di dashboard (#45); hapus saat issue-nya selesai.
- Di CI (`CI` terisi) `forbidOnly` dan `failOnFlakyTests` aktif dengan retry 1 hanya untuk trace: test yang lulus setelah retry tetap gagal. Lokal retry 0.
- Spec tidak berbagi state (mock route, GET, dan POST/PUT yang ditolak 403 sebelum menulis), jadi `fullyParallel` aktif. Worker tetap 1 di lokal dan CI: di lokal `next dev` mengompilasi on-demand dan run 5 worker menaikkan load mesin sampai login timeout.
- E2E lokal tanpa `E2E_BASE_URL` memakai `next dev` lewat `webServer` (`scripts/e2e-server.sh`); di CI, job `e2e` menguji image produksi lewat `E2E_BASE_URL` (#44 selesai: cookie session mengikuti protokol URL).
- Pasang browser sekali: `bunx playwright install chromium`.
- `test:e2e` berjalan lewat `scripts/browser-slot.sh`, yang mengambil satu browser slot mesin (`TESTING.md` §5e) dan langsung menjalankan perintah bila `CI` terpasang. Bila slot dipakai, perintah menunggu lalu keluar dengan kode 75 tanpa menyalakan browser. Di lokal, `with-browser-slot` harus ada di `PATH` (`python3 ../../setup/machine-sync.py apply --only local-bin-links`). Sub-agent tidak menjalankan lane ini; lane ini dijalankan sekali di gate.
- Batas worker lokal adalah nilai terkecil antara `PW_WORKERS` (anggaran mesin, default 2) dan batas repo ini, yaitu 1. Run dibatasi `globalTimeout` 30 menit.
- Trace, screenshot, dan video hanya disimpan saat gagal, di `test-results/` (di-gitignore). CI menjalankan job `e2e` di setiap PR, mencetak log container, dan mengunggah `test-results/` serta `playwright-report/` bila gagal.

Kinara menegakkan akses di API, bukan di routing halaman: halaman role lain tetap terbuka, tetapi menunya disembunyikan dan API-nya menjawab 403.

### Baseline tangkapan layar (issue #60)

`tests/e2e/visual-baseline.spec.ts` merekam delapan halaman acuan (login,
dashboard, daftar tim, detail tim via dialog "Kelola Anggota Tim", daftar
pegawai, rencana kinerja, satu formulir via dialog "Buat Tim Baru" (bukan
dialog tambah pegawai — tombolnya tersembunyi saat `MENARA_READ_ONLY=true` di
env E2E), satu dialog via konfirmasi "Hapus Tim") pada lebar desktop dan 390px, dengan akun
uji `ppk@test.local` dan seed tetap. Rekaman pertama dari kode sebelum migrasi
Tailwind 4 (#59/#61) jadi baseline; tiket #60 sendiri tidak mengubah tampilan.

- Project Playwright terpisah `visual-baseline` (`playwright.config.ts`), **tidak**
  ikut `bun run test:e2e` rutin. Jalankan sengaja: `bun run test:e2e:baseline`.
- Ambang selisih "sama": `VISUAL_DIFF_MAX_PIXEL_RATIO` (0,01 = 1% piksel) di
  `tests/e2e/visual-baseline.constants.ts`.
- Snapshot tersimpan di `test-results/visual-baseline/` (di-gitignore;
  `snapshotPathTemplate` di `playwright.config.ts`) — bukan artefak repo.
- Determinisme: animasi dinonaktifkan bawaan Playwright (`toHaveScreenshot`
  default `animations: 'disabled'`), jam dibekukan via `page.clock.install()`,
  dan setiap capture menunggu elemen halaman nyata terlihat (tanpa sleep tetap
  atau `networkidle`, sesuai lint `playwright/no-wait-for-timeout` dan
  `playwright/no-networkidle`).

## Profil lane

Kinara adalah app Next.js full stack (`TESTING.md` §9). Bobot utama test ada di tier integration, lewat route handler dan server action terhadap Postgres uji. Lane browser hanya untuk form login, smoke matriks role dengan axe, dan beberapa journey UI. Test baru untuk logika atau otorisasi masuk ke tier integration, bukan ke E2E.

## Kategori skenario

Kategori TESTING.md §7 yang dipakai kinara:

1. autentikasi dan sesi: login tiap akun role, `nonaktif` dan `tanpaunit` ditolak (`tests/integration/seed/test-accounts.test.ts`);
2. matriks akses role, termasuk kasus ditolak (`tests/e2e/role-matrix.spec.ts`);
3. alur utama per entitas (IKU → RK Ketua → Proyek → Kegiatan/RK Anggota → Aktivitas);
4. validasi dan kasus tepi;
5. transisi status dan persetujuan (usulan aktivitas, lampiran, revisi IKU);
6. kontrak integrasi (KIPAPP, Menara);
7. job latar (cron penugasan, notifikasi deadline);
10. isolasi data antar-unit (`pegawai2` di Unit Uji B).

## CI

`.github/workflows/ci.yml` berjalan di runner bersama `[self-hosted, bps6500]` dan ditegakkan oleh `tests/unit/ci/workflow-runner-policy.test.ts`. Tiga job:

- `security`: `bun audit --audit-level=critical`, Gitleaks (rentang PR atau riwayat `HEAD` saat push), dan zizmor pada `.github/workflows`. Audit berjalan lebih dulu; Gitleaks dan zizmor memakai `!cancelled()` sehingga tetap berjalan walau audit gagal.
- `quality`: install `--frozen-lockfile`, typecheck, lint, migrasi, `test:coverage` terhadap service Postgres, build image produksi, lalu smoke `/api/health` (start dan restart idempoten).
- `e2e`: membangun image produksi (`Dockerfile`), menjalankan container dengan `NODE_ENV=production` pada network service Postgres dan port loopback dinamis (`127.0.0.1::3000`), menunggu kesiapan `/api/health` dan `/login`, men-seed DB `kinara_e2e_test` dari host (env non-produksi), lalu menjalankan Playwright dengan `E2E_BASE_URL` menunjuk container. Saat gagal, log container dicetak dan `test-results/` + `playwright-report/` diunggah sebagai artefak. Lokal (`bun run test:e2e` tanpa `E2E_BASE_URL`) tetap berjalan lewat `webServer` (`scripts/e2e-server.sh`).

Higiene: `permissions: contents: read` di level workflow, `concurrency` per workflow+ref (run PR lama dibatalkan, push tidak), `timeout-minutes` per job, setiap `uses:` dipin ke SHA penuh dengan komentar versi, dan `persist-credentials: false` di setiap checkout. zizmor memakai severity default; suppression hanya inline dengan alasan. Cache install Bun sengaja tidak dipakai: setiap job mengisolasi `BUN_INSTALL` ke direktori job di runner bersama.

### Ambang `bun audit`

Diukur 2026-11-27 terhadap `bun.lock` (`next` 16.4.6): `--audit-level=critical` melaporkan 0 temuan (exit 0), sedangkan `--audit-level=high` melaporkan 11 temuan `high` (`zod`, `js-yaml`, `deepmerge-ts`, `vite`, `@fastify/busboy`, `@grpc/grpc-js`, `effect`, `browserslist`). Ambang dipasang di `critical` agar job `security` hijau sambil memblokir celah kritis; penaikan ambang ke `high` membutuhkan issue lanjutan untuk pembaruan dependency tersebut.

## Redis

Test tidak memakai Redis. Tanpa `REDIS_URL`, `cacheAside()` berjalan `BYPASS`, dan test dashboard/search memastikan API tetap melayani.
