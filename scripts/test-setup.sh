#!/bin/bash

# Test Setup Script
# Prepares the test database and runs migrations

echo "🧪 Setting up test environment..."

# Check if .env.test exists
if [ ! -f .env.test ]; then
    echo "⚠️  .env.test not found. Creating from .env.example..."
    if [ -f .env.example ]; then
        cp .env.example .env.test
        echo "✅ Created .env.test - please update DATABASE_URL"
    else
        echo "❌ .env.example not found"
        exit 1
    fi
fi

# Load test environment variables
set -a
source .env.test
set +a

echo "📦 Installing dependencies..."
npm install --save-dev vitest-mock-extended @types/node

echo "🗄️  Setting up test database..."
npx prisma migrate deploy

echo "🌱 Generating Prisma client..."
npx prisma generate

echo "✅ Test environment ready!"
echo ""
echo "Run tests with:"
echo "  npm test                 # All tests"
echo "  npm run test:ui          # UI mode"
echo "  npm test -- --coverage   # With coverage"
