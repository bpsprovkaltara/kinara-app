#!/usr/bin/env bash
# Siapkan environment uji: pastikan .env.test ada, jalankan migrate & generate Prisma.
# Usage: bun run test:setup
#        bash scripts/test-setup.sh

set -euo pipefail

echo "🧪 Setting up test environment with host-local PostgreSQL..."

if [ ! -f .env.test ]; then
  echo "⚠️  .env.test not found. Creating from .env.example..."
  if [ -f .env.example ]; then
    cp .env.example .env.test
    echo "✅ Created .env.test — set DATABASE_URL to host-local database kinara_test"
  else
    echo "❌ .env.example not found"
    exit 1
  fi
fi

set -a
# shellcheck disable=SC1091
source .env.test
set +a

if [[ ! "${DATABASE_URL:-}" =~ ^postgres(ql)?://[^@/]+@(localhost|127\.0\.0\.1)(:[0-9]+)?/ ]]; then
  echo "❌ Test DATABASE_URL must target host-local PostgreSQL (localhost/127.0.0.1)"
  exit 1
fi

echo "📦 Installing dependencies (if needed)..."
if command -v bun >/dev/null 2>&1; then
  bun install
else
  echo "❌ bun is required (see packageManager in package.json)"
  exit 1
fi

echo "🗄️  Applying migrations..."
bunx prisma migrate deploy

echo "🌱 Generating Prisma client..."
bunx prisma generate

echo "✅ Test environment ready!"
echo ""
echo "Run tests:"
echo "  bun run test"
echo "  bun run test:ui"
