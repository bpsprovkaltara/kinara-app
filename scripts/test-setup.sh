#!/usr/bin/env bash
# Siapkan environment uji: pastikan .env.test ada, pasang dependency, generate Prisma.
# DB uji kinara_<slug>_test dibuat otomatis oleh `scripts/bun-test-integration.ts` (docs/testing.md).
# Usage: bun run test:setup
#        bash scripts/test-setup.sh

set -euo pipefail

if [ ! -f .env.test ]; then
  cp .env.test.example .env.test
  echo "✅ Created .env.test — set TEST_DATABASE_URL to host-local PostgreSQL (no DB name)"
fi

if ! command -v bun >/dev/null 2>&1; then
  echo "❌ bun is required (see packageManager in package.json)"
  exit 1
fi

bun install
bunx prisma generate

echo "✅ Test environment ready! Run: bun run test"
