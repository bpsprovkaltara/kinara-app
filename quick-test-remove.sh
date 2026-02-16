#!/bin/bash

# Quick test script untuk remove member
# Usage: ./quick-test-remove.sh

set -e

echo "========================================"
echo "Quick Test: Remove Member dari Tim"
echo "========================================"
echo ""

# Check if server is running
echo "1. Checking if dev server is running..."
if curl -s http://localhost:3000 > /dev/null; then
  echo "   ✅ Server is running"
else
  echo "   ❌ Server not running. Please run: npm run dev"
  exit 1
fi

echo ""
echo "2. Testing API authentication..."
# Try to access protected endpoint
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/v1/tim)
if [ "$RESPONSE" = "401" ]; then
  echo "   ✅ Auth is working (401 Unauthorized expected)"
else
  echo "   ⚠️  Got status $RESPONSE (expected 401)"
fi

echo ""
echo "3. Please test manually in browser:"
echo ""
echo "   Step 1: Open http://localhost:3000/login"
echo "   Step 2: Login with admin@example.com / Admin123!"
echo "   Step 3: Go to http://localhost:3000/tim"
echo "   Step 4: Open DevTools Console (F12)"
echo "   Step 5: Click 'Kelola Anggota Tim' on any team"
echo "   Step 6: Try to remove a member"
echo "   Step 7: Check console logs for debugging info"
echo ""
echo "Expected logs pattern:"
echo "   [DELETE anggota] Attempting to remove..."
echo "   [PrismaAnggotaTimRepository] findById..."
echo "   [RemoveAnggotaTimUseCase] Finding anggota..."
echo "   [RemoveAnggotaTimUseCase] Successfully removed..."
echo ""
echo "========================================"
echo "Database Check Available:"
echo "   npm run db:studio"
echo "   Then check 'anggota_tim' table"
echo "   Look for 'deleted_at' column"
echo "========================================"
