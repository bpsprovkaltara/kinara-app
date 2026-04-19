#!/usr/bin/env bash
# Siapkan environment uji: pastikan .env.test ada, jalankan migrate & generate Prisma.
# Usage: pnpm test:setup
#        bash scripts/test-setup.sh

set -euo pipefail

echo "🧪 Setting up test environment..."

if [ ! -f .env.test ]; then
  echo "⚠️  .env.test not found. Creating from .env.example..."
  if [ -f .env.example ]; then
    cp .env.example .env.test
    echo "✅ Created .env.test — update DATABASE_URL for your test database"
  else
    echo "❌ .env.example not found"
    exit 1
  fi
fi

set -a
# shellcheck disable=SC1091
source .env.test
set +a

echo "📦 Installing dependencies (if needed)..."
if command -v pnpm >/dev/null 2>&1; then
  pnpm install
else
  echo "❌ pnpm is required (see packageManager in package.json)"
  exit 1
fi

echo "🗄️  Applying migrations..."
pnpm exec prisma migrate deploy

echo "🌱 Generating Prisma client..."
pnpm exec prisma generate

echo "✅ Test environment ready!"
echo ""
echo "Run tests:"
echo "  pnpm test"
echo "  pnpm run test:ui"
