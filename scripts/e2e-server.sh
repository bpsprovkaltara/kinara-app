#!/usr/bin/env bash
# Server E2E: DB kinara_<slug>_e2e_test dari templat uji, seed (termasuk akun
# uji), lalu next dev di PORT pilihan playwright.config.ts.

set -euo pipefail
: "${PORT:?PORT wajib diisi oleh playwright.config.ts}"

DATABASE_URL="$(bun scripts/e2e-prepare-db.ts)"
export DATABASE_URL
bun run db:seed
exec bun --bun next dev --port "$PORT"
