#!/usr/bin/env bash
# Server E2E: DB kinara_<slug>_e2e_test dari templat uji, seed (termasuk akun
# uji), lalu jalankan build produksi di PORT pilihan playwright.config.ts.

set -euo pipefail
: "${PORT:?PORT wajib diisi oleh playwright.config.ts}"

DATABASE_URL="$(bun scripts/e2e-prepare-db.ts)"
export DATABASE_URL
NODE_ENV=development bun run db:seed
[[ "${E2E_SKIP_BUILD:-}" == 1 ]] || bun run build
# Loopback saja karena akun dan database ini khusus pengujian.
exec bun run start --port "$PORT" --hostname 127.0.0.1
