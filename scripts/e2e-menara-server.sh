#!/usr/bin/env bash
# Menjalankan server E2E hanya dengan PostgreSQL lokal kinara_test.

set -euo pipefail

set -a
# shellcheck disable=SC1091
source .env.test
set +a

node -e '
const url = new URL(process.env.DATABASE_URL ?? "");
const database = decodeURIComponent(url.pathname.slice(1));
if (!["localhost", "127.0.0.1"].includes(url.hostname) || database !== "kinara_test") {
  throw new Error("E2E Menara hanya boleh memakai PostgreSQL lokal kinara_test");
}
'

pnpm run db:seed
exec pnpm run dev
