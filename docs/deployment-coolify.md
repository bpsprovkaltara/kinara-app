# Deployment Kinara ke Coolify

Dokumen ini adalah checklist operator. Tidak ada langkah di bawah yang dijalankan
otomatis dari laptop atau CI.

## Resource aplikasi

- Pilih **Dockerfile** sebagai build pack dan deploy hanya commit yang seluruh
  quality gate-nya hijau.
- Port aplikasi: `3000`; readiness path: `GET /api/health`.
- Mount persistent storage ke `/app/data/uploads`. Pastikan user container UID
  `1001` dapat menulis sebelum smoke test upload.
- Migration berjalan otomatis saat container start lewat
  `scripts/docker-entrypoint.sh` (`prisma migrate deploy` dengan retry), termasuk
  deploy pertama ke database kosong. Tidak ada langkah manual.
- Aplikasi production tetap dibangun dari `Dockerfile`. PostgreSQL dapat berupa
  resource Docker terkelola Coolify atau service Compose profile `production`;
  jangan mengekspos port database ke host publik.

## Environment wajib

Gunakan secret store Coolify, bukan repository. Nilai URL produksi wajib HTTPS.

```dotenv
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<database>
REDIS_URL=redis://<host>:6379/0
AUTH_SECRET=<random-minimum-32-bytes>
NEXTAUTH_SECRET=<same-value-as-AUTH_SECRET>
AUTH_URL=https://<domain>
NEXTAUTH_URL=https://<domain>
NEXT_PUBLIC_APP_URL=https://<domain>
CRON_SECRET=<random-secret>
FIREBASE_SERVICE_ACCOUNT=<base64-service-account-json>
UPLOAD_DIR=/app/data/uploads
UPLOAD_QUOTA_BYTES=104857600
```

## Scheduled task

Aktifkan scheduler hanya sesudah migration, readiness, login, FCM, dan volume
upload lulus. Jangan tulis secret langsung ke command yang tersimpan bila Coolify
dapat melakukan ekspansi environment variable.

Deadline, setiap 15 menit (`*/15 * * * *`):

```sh
curl --fail --silent --show-error --request POST \
  --header "x-cron-secret: $CRON_SECRET" \
  "https://<domain>/api/v1/cron/notifikasi/deadline"
```

Cleanup staged upload yatim, setiap jam (`17 * * * *`):

```sh
curl --fail --silent --show-error --request POST \
  --header "x-cron-secret: $CRON_SECRET" \
  "https://<domain>/api/v1/cron/uploads/cleanup"
```

Cleanup menghapus staged upload yang belum diklaim setelah 24 jam. Jadwalkan
terpisah dari deadline agar kegagalan storage tidak menahan notifikasi.

Cron penugasan existing dikonfigurasi sebagai task terpisah dengan header yang
sama. Endpoint-nya adalah `open-cycles`, `release-scheduled`, `close-cycles`, dan
`auto-assess` di bawah `/api/v1/cron/penugasan/`. Pilih jadwal bisnisnya secara
manual; jangan gabungkan dengan deadline karena failure dan retry harus terpisah.

## Backup, smoke test, dan rollback

1. Aktifkan backup PostgreSQL terjadwal dan enkripsi retention di storage berbeda.
2. Uji restore ke database sementara, lalu cocokkan migration dan row count penting.
3. Smoke test: `/api/health`, login web/mobile, `/auth/me`, baca aktivitas/tim/RK,
   upload foto dan PDF, download sebagai user berwenang, FCM, serta cron manual.
4. Catat immutable image/tag dan migration pada setiap release.
5. Jika aplikasi gagal tetapi schema masih kompatibel, rollback ke image sebelumnya.
   Jika migration tidak backward-compatible, hentikan trafik dan ikuti restore/runbook
   migration yang sudah diuji; jangan menjalankan `migrate reset` di production.
