#!/bin/sh
# Terapkan migrasi Prisma yang tertunda, lalu jalankan server Next.js.
# Database kosong ikut tertangani: rantai prisma/migrations lengkap dari nol.
# `bun run` dipakai karena bin prisma ber-shebang node, sedangkan image tanpa Node;
# bun run memetakan `node` ke bun.
set -e

# DB bisa belum siap saat container baru start (race Coolify/compose).
attempts=10
i=1
while [ "$i" -le "$attempts" ]; do
  echo "[entrypoint] prisma migrate deploy (percobaan $i/$attempts)..."
  if bun run db:migrate:deploy; then
    echo "[entrypoint] migrasi mutakhir."
    break
  fi
  if [ "$i" -eq "$attempts" ]; then
    echo "[entrypoint] migrasi gagal setelah $attempts percobaan, berhenti." >&2
    exit 1
  fi
  i=$((i + 1))
  sleep 3
done

echo "[entrypoint] menjalankan server."
exec "$@"
