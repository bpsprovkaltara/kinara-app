# Operasi — Kinara

Runbook mengikuti Dockerfile, Compose, CI, route health dan environment example aktif. [API](api.md), [database](database.md), [architecture](architecture.md).

## Environment

Lokal: PostgreSQL 16 pada host, http://localhost:3000. Compose profile production hanya infrastruktur staging/production, tidak menjalankan app. CI memakai Node 22 dan database kinara_test. Hosting incumbent Coolify build pack Dockerfile.

URL staging/production, DB target dan branch deploy: diisi operator — belum ditetapkan. CI memeriksa push main/develop/refactor dan PR main/develop; bukan bukti deployment/tag otomatis.

## Environment variables

Semua nilai via secret store (Coolify), bukan repository. `openssl rand -base64 32` untuk secret.

| Variable | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | ya | PostgreSQL 16, mis. `postgresql://app:secret@db:5432/kinara` |
| `AUTH_SECRET` / `NEXTAUTH_SECRET` | ya | 32-byte acak; kedua nama diset nilai sama |
| `AUTH_URL` / `NEXTAUTH_URL` | ya | URL kanonik HTTPS — mismatch merusak cookie JWT |
| `REDIS_URL` | tidak | Redis 7 — **aktif** (`cacheAside()` + invalidasi versioned); tanpa ini request jalan normal dengan status `BYPASS` |
| `NEXT_PUBLIC_APP_URL` | tidak | URL publik untuk sisi klien |
| `CRON_SECRET` | ya (prod) | auth header `x-cron-secret` untuk `/api/v1/cron/*` |
| `FIREBASE_SERVICE_ACCOUNT` | ya (push) | service account JSON base64 (FCM) |
| `UPLOAD_DIR` | ya (prod) | default `/app/data/uploads`, mount persistent |
| `UPLOAD_QUOTA_BYTES` | tidak | default `104857600` |



| Variable tambahan | Wajib | Keterangan |
|---|---|---|
| MENARA_BASE_URL / MENARA_API_KEY | untuk sync | Backend read-only Menara |
| MENARA_READ_ONLY | opsional | Literal "true" mengunci create/delete dan membatasi update lokal role/atasan |
| PUSH_TEST_ENABLED / PUSH_TEST_PEGAWAI_ID | hanya opt-in test | Push nyata perlu permintaan pengguna, jangan default |
| API_PROFILE | opsional | Profil telemetry API |
| POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_DB | Compose production | Nama/kredensial DB infrastruktur; DB default kinara |

Nilai hanya dari `.env.example`/secret manager. Secret backend tidak berprefix NEXT_PUBLIC_.

## Build dan image

Build deps/builder/runner dengan base di `Dockerfile` (semua `node:22-alpine`, pnpm 10.30 via corepack):

| Stage | Isi |
|---|---|
| `deps` | `pnpm install --frozen-lockfile` |
| `builder` | `pnpm db:generate`, `pnpm build`, `pnpm prune --prod` |
| `runner` | non-root `nextjs` (uid 1001); `HEALTHCHECK` mem-curl `/api/health` |

Health container memakai GET /api/health dan readiness PostgreSQL, bukan sekadar halaman login.

Mount persistent `/app/data/uploads` dengan UID 1001 writable sebelum smoke test.



Docker dan semua CI job masih menyiapkan pnpm 10.30.0, sementara packageManager/lock WIP 12.6.0. Perbedaan dicatat; source tidak diubah pada pembaruan dokumentasi. Runner memakai pnpm start, bukan standalone server.js.

## Deploy procedure

```mermaid
flowchart TD
    A[Merge PR ke main] --> B[CI: type-check + lint + test]
    B --> C{Lulus?}
    C -->|Tidak| D[Perbaiki, ulangi]
    C -->|Ya| E[Build image kinara:SHA-pendek]
    E --> F[prisma migrate deploy ke DB target]
    F --> G[Ganti container]
    G --> H{GET /api/health 200?}
    H -->|Tidak| I[Rollback]
    H -->|Ya| J[Selesai]
```

```bash
IMAGE_TAG=$(git rev-parse --short HEAD)
docker build -t "kinara:$IMAGE_TAG" .

# Migration — satu kali per release (jangan db push / migrate dev di production)
docker run --rm --env-file /etc/kinara/production.env \
  "kinara:$IMAGE_TAG" pnpm db:migrate:deploy

# Ganti container
docker stop kinara && docker rm kinara
docker run -d --name kinara --env-file /etc/kinara/production.env \
  -p 3000:3000 -v kinara_uploads:/app/data/uploads "kinara:$IMAGE_TAG"

# Verifikasi
curl -f http://localhost:3000/api/health
```



Sebelum mengganti container, persiapkan volume kinara_uploads agar writable oleh UID 1001 serta pastikan network menuju PostgreSQL/Redis. Contoh env-file menunjuk konfigurasi operator yang telah disiapkan; jangan menjalankannya terhadap target yang belum diverifikasi.

## Scheduled tasks

Aktifkan hanya setelah migration, readiness, login, FCM, dan volume upload
lulus. Jangan menulis secret literal ke command — pakai ekspansi env Coolify.

| Jadwal | Endpoint | Catatan |
|---|---|---|
| `*/15 * * * *` | `POST /api/v1/cron/notifikasi/deadline` | Jadwal rekomendasi runbook, bukan scheduler yang dibundel. |
| `17 * * * *` | `POST /api/v1/cron/uploads/cleanup` | hapus staged upload yatim >24 jam; terpisah dari deadline |
| (jadwal bisnis manual) | `POST /api/v1/cron/penugasan/{open-cycles, release-scheduled, close-cycles, auto-assess}` | jangan digabung dengan deadline — failure/retry harus terpisah |

Semua memakai header `x-cron-secret: $CRON_SECRET`.



`POST /api/v1/cron/integrations/menara` memakai lease/fencing; jadwal sync: diisi operator — belum ditetapkan. Secret unset, header kosong atau mismatch → 401. Cron network dan transaksi tidak boleh digabung; setiap task punya failure/retry terpisah. Jadwal di tabel adalah konfigurasi operasional yang perlu dipasang, bukan klaim sudah aktif.

## Health check dan monitoring

`GET /api/health` publik, header Cache-Control: no-store: HTTP 200 `{ "status": "ready" }` ketika database siap, HTTP 503 `{ "status": "unavailable" }` bila gagal; tidak membeberkan exception/koneksi. Docker menguji route ini tiap 30s, timeout 5s, start-period 20s, retries 3.

Read agregat memakai withApiTelemetry (Server-Timing dan status cache); Redis failure menghasilkan BYPASS. Alert/dashboard monitoring: diisi operator — belum ditetapkan. Gunakan log minimisasi, curl health, SELECT 1 dan status migration untuk diagnosis.

## Backup dan restore

```bash
# Backup
pg_dump --format=custom --no-acl --no-owner \
  -d "$DATABASE_URL" -f "kinara_$(date +%Y%m%d_%H%M%S).dump"

# Restore
pg_restore --no-acl --no-owner -d "$DATABASE_URL" kinara_restore.dump
```

Jadwalkan backup PostgreSQL periodik dengan retention terenkripsi di storage
terpisah; uji restore ke database sementara dan cocokkan migration + row
count penting sebelum dipercaya.



Retensi, lokasi storage dan recovery objective: diisi operator — belum ditetapkan. Uploads dibackup bersama DB karena metadata lampiran/staged ada di DB; Redis cache bukan sumber data utama.

## Rollback

**Aplikasi saja (tanpa perubahan skema):** jalankan ulang container dengan
`kinara:<PREVIOUS_TAG>`.

**Dengan perubahan skema:** Prisma tidak membuat down migration otomatis.
Sebelum migration destruktif: backup dulu; rollback = restore backup +
jalankan image lama. Migration additive (kolom/tabel baru dengan default)
umumnya aman — versi lama mengabaikan kolom tak dikenal. `migrate reset`
**dilarang** di production.



Pastikan image lama dan migration/schema kompatibel, kembalikan uploads yang sesuai bila restore DB. Verifikasi readiness serta login/akses domain setelah rollback.

## Playbook insiden

Kontak on-call dan dashboard monitoring: diisi operator — belum ditetapkan.

Kondisi umum:

```bash
curl -f http://localhost:3000/api/health          # aplikasi + DB
docker ps --filter name=kinara                    # container
docker logs kinara --tail 100                     # log
psql "$DATABASE_URL" -c "SELECT 1;"               # DB
df -h                                             # disk
```

| Level | Definisi | Respons |
|---|---|---|
| P1 | App down, semua user | segera |
| P2 | Fitur inti rusak (login, CRUD) | < 1 jam |
| P3 | Fitur non-inti, ada workaround | < 4 jam |
| P4 | Minor | hari kerja berikutnya |

**P1 — aplikasi tidak merespons** (timeout, 502/503): `docker logs kinara --tail 200`
→ `docker restart kinara` → `curl /api/health`. Tetap gagal → cek DB; crash
berulang → rollback ke `kinara:<PREVIOUS_TAG>`.

**P1 — database unreachable** (`PrismaClientInitializationError`, 500 massal):
`docker restart kinara_postgres` (atau service Coolify) → `psql "$DATABASE_URL" -c 'SELECT 1;'`
→ `docker restart kinara` (bangun ulang pool). Disk penuh → kosongkan/expand volume.

**P2 — login gagal terus:** verifikasi `AUTH_SECRET` ter-set, `AUTH_URL`
cocok domain aktual (mismatch merusak JWT cookie), status user aktif:

```bash
psql "$DATABASE_URL" -c "SELECT id, email, is_active, deleted_at FROM users WHERE email = 'user@example.com';"
```

**P2 — error rate tinggi:** `docker logs kinara --tail 500 | rg -i prisma`
(schema mismatch?) → status migration:

```bash
psql "$DATABASE_URL" -c "SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY finished_at DESC LIMIT 5;"
```

**P3 — API lambat:**

```bash
psql "$DATABASE_URL" -c "SELECT pid, now()-query_start AS durasi, left(query,80)
  FROM pg_stat_activity WHERE now()-query_start > interval '5 seconds' AND state='active';"
psql "$DATABASE_URL" -c "SELECT relname, seq_scan, idx_scan FROM pg_stat_user_tables ORDER BY seq_scan DESC LIMIT 10;"
```

**P3 — disk mepet:** `du -sh /var/lib/docker/volumes/*` +
`pg_size_pretty(pg_database_size(...))` + `docker image prune -a --filter until=720h`.

**Rutinitas lain:**

```bash
# Mutasi operasional: hanya setelah target dan persetujuan operator diverifikasi.
psql "$DATABASE_URL" -c "UPDATE users SET is_active = false WHERE email = 'user@example.com';"

# Audit trail (prototype ADR 0003 — entity lain menyusul)
psql "$DATABASE_URL" -c "SELECT verb, field, old_value, new_value, created_at FROM activity_logs
  WHERE entity_type = 'pegawai' AND entity_id = '<uuid>' ORDER BY created_at DESC LIMIT 20;"

# Migration status/deploy via image (tanpa pull kode)
docker run --rm --env-file /etc/kinara/production.env kinara:<tag> pnpm exec prisma migrate status
docker run --rm --env-file /etc/kinara/production.env kinara:<tag> pnpm db:migrate:deploy
```

Setelah insiden P1/P2: timeline, root cause, fix terverifikasi, task pencegahan,
dan runbook ini diperbarui bila muncul skenario baru.
