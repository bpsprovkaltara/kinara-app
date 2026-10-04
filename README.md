# Kinara — Sistem Manajemen Kinerja ASN

Aplikasi manajemen kinerja pegawai BPS: perencanaan IKU, tim, rencana kinerja, proyek, aktivitas, bukti dan penugasan periodik. Web dipakai pegawai, ketua tim, PPK dan Admin HR; API juga melayani Kinara Mobile.

URL produksi: diisi operator — belum ditetapkan.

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
  klien mobile [Kinara Mobile](../kinara-mobile).
- **Notifikasi** tersimpan di database untuk web, plus push FCM ke Android.
- **Integrasi eksternal**: Menara (sinkronisasi pegawai, read-only) dan KIPAPP
  (impor tim matriks dan proyek).
- **Audit trail** (prototype): `ActivityLog` terpasang untuk mutasi Pegawai;
  rollout entity lain bertahap — lihat ADR 0003. Soft delete menyeluruh.

## Teknologi

| Area | Versi aktif / sumber |
|---|---|
| Framework | Next.js 16.3.3, React 19.2.8 |
| Bahasa | TypeScript 5.9.3, strict |
| Database | PostgreSQL 16 (Compose), Prisma CLI/client 7.8.0, adapter-pg 7.10.0 |
| Cache | Redis 7 (Compose), ioredis 5.11.0 |
| Auth | NextAuth 5.0.0-beta.32; cookie web + bearer mobile |
| UI | Tailwind 3.4.19, shadcn/ui, Radix, Geist 1.7.0 |
| Data/form | React Query 5.100.6, React Hook Form 7.74.0, Zod 4.5.4 |
| Push | firebase-admin 14.2.0 |
| Pengujian | Vitest 3.2.6, Playwright 1.61.0 |
| Runtime/paket | Docker dan CI Node 22; packageManager pnpm 12.6.0 |

Versi dependency adalah versi resolved importer runtime dari **seluruh** `pnpm-lock.yaml` multi-document; header package-manager tidak menggantikan importer. Versi server/container berasal dari Dockerfile, Compose, dan CI; `package.json` menentukan script serta packageManager.

Dockerfile masih menyiapkan pnpm 10.30.0 secara eksplisit, sementara manifest WIP pin 12.6.0. Dokumentasi mencatat perbedaan ini; source deployment belum diubah.

## Mulai cepat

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

Buka http://localhost:3000. Seed demo dan akun ada di `prisma/seeds/demo-fixtures.ts`; gunakan hanya pada database lokal. Rincian setup dan test database terpisah di [pengembangan](docs/development.md).

## Deployment

Dockerfile Node 22, runner non-root port 3000, health `/api/health`. Compose hanya PostgreSQL 16/Redis 7 dengan profile `production`. Migrasi terpisah sebelum mengganti image; mount uploads persisten. [Runbook operasi](docs/operations.md).

## Kontribusi

Ikuti [AGENTS.md](AGENTS.md) dan [pengembangan](docs/development.md). Pertahankan dependency rule, authz, data dan WIP; Conventional Commits berbahasa Indonesia. Verifikasi proporsional sebelum review. Paket `private: true`; penggunaan internal, belum ada lisensi publik.

## Keamanan

Secret melalui environment/secret manager, jangan masuk source atau log. Authz wajib fail-closed. Bearer menang atas cookie, cron ber-secret, upload terverifikasi dan soft delete wajib. Rincian pada [AGENTS.md](AGENTS.md). Kontak pelaporan: diisi operator — belum ditetapkan.

## Dokumentasi

| Dokumen | Fungsi |
|---|---|
| [AGENTS.md](AGENTS.md) · [CLAUDE.md](CLAUDE.md) | Hukum agent; CLAUDE symlink ke AGENTS |
| [PRODUCT.md](PRODUCT.md) | Fakta produk durabel |
| [DESIGN.md](DESIGN.md) | Authority visual dan token normatif |
| [architecture](docs/architecture.md) | Lapisan, aliran request, kontrak lint dan pengecualian |
| [api](docs/api.md) | Auth, endpoint, envelope dan contoh |
| [database](docs/database.md) | Model, relasi, index, migrasi dan akses data |
| [operations](docs/operations.md) | Deployment, health, backup, rollback dan insiden |
| [development](docs/development.md) | Setup, seluruh scripts, testing dan kontribusi |
| [code-documentation](docs/code-documentation.md) | Komentar/JSDoc dan generator dokumentasi |
| [ADR 0001](docs/decisions/0001-record-architecture-decisions.md) | Proses pencatatan keputusan |
| [ADR 0002](docs/decisions/0002-result-use-cases-and-authz-policy-boundaries.md) | Result dan policy authz |
| [ADR 0003](docs/decisions/0003-activity-log-interception.md) | Activity log interception |

Proyek terkait: [Kinara Mobile](../kinara-mobile), [Menara](../menara).
