/**
 * Test script untuk remove member dari tim
 *
 * Cara pakai:
 * 1. Login ke aplikasi di browser
 * 2. Buka Network tab di DevTools
 * 3. Copy cookie dari request
 * 4. Update COOKIE_VALUE di script ini
 * 5. Run: npx tsx test-remove-member.ts
 */

const BASE_URL = 'http://localhost:3000/api/v1';

// TODO: Update dengan cookie dari browser setelah login
const COOKIE_VALUE = 'your-cookie-here';

async function testRemoveMember() {
  try {
    // 1. Get list of tim
    console.log('\n1. Fetching tim list...');
    const timResponse = await fetch(`${BASE_URL}/tim`, {
      headers: {
        'Cookie': COOKIE_VALUE,
      },
    });
    const timData = await timResponse.json();
    console.log('Tim list:', JSON.stringify(timData, null, 2));

    if (!timData.data || timData.data.length === 0) {
      console.log('❌ No tim found');
      return;
    }

    const firstTim = timData.data[0];
    console.log(`\n✓ Using tim: ${firstTim.name} (${firstTim.id})`);

    // 2. Get anggota list for this tim
    console.log('\n2. Fetching anggota list...');
    const anggotaResponse = await fetch(`${BASE_URL}/tim/${firstTim.id}/anggota`, {
      headers: {
        'Cookie': COOKIE_VALUE,
      },
    });
    const anggotaData = await anggotaResponse.json();
    console.log('Anggota list:', JSON.stringify(anggotaData, null, 2));

    if (!anggotaData.data || anggotaData.data.length === 0) {
      console.log('❌ No anggota found in this tim');
      return;
    }

    const firstAnggota = anggotaData.data[0];
    console.log(`\n✓ Target anggota: ${firstAnggota.id}`);

    // 3. Try to remove anggota
    console.log('\n3. Attempting to remove anggota...');
    const removeResponse = await fetch(
      `${BASE_URL}/tim/${firstTim.id}/anggota/${firstAnggota.id}`,
      {
        method: 'DELETE',
        headers: {
          'Cookie': COOKIE_VALUE,
          'Content-Type': 'application/json',
        },
      }
    );

    console.log('Response status:', removeResponse.status);
    console.log('Response headers:', Object.fromEntries(removeResponse.headers.entries()));

    const removeResult = await removeResponse.json();
    console.log('Remove result:', JSON.stringify(removeResult, null, 2));

    if (removeResponse.ok) {
      console.log('\n✅ SUCCESS: Anggota removed successfully');
    } else {
      console.log('\n❌ FAILED: Failed to remove anggota');
      console.log('Error:', removeResult.error);
    }

    // 4. Verify removal
    console.log('\n4. Verifying removal...');
    const verifyResponse = await fetch(`${BASE_URL}/tim/${firstTim.id}/anggota`, {
      headers: {
        'Cookie': COOKIE_VALUE,
      },
    });
    const verifyData = await verifyResponse.json();
    console.log('Updated anggota list:', JSON.stringify(verifyData, null, 2));

    const stillExists = verifyData.data?.some((a: any) => a.id === firstAnggota.id);
    if (stillExists) {
      console.log('\n❌ VERIFICATION FAILED: Anggota still exists in list');
    } else {
      console.log('\n✅ VERIFICATION PASSED: Anggota no longer in list');
    }

  } catch (error) {
    console.error('\n❌ ERROR:', error);
  }
}

// Instructions
console.log('='.repeat(60));
console.log('TEST: Remove Member from Tim');
console.log('='.repeat(60));

if (COOKIE_VALUE === 'your-cookie-here') {
  console.log('\n⚠️  SETUP REQUIRED:');
  console.log('1. Login to http://localhost:3000');
  console.log('2. Open DevTools → Network tab');
  console.log('3. Find any API request to /api/v1/');
  console.log('4. Copy the "Cookie" header value');
  console.log('5. Update COOKIE_VALUE in this script');
  console.log('6. Run: npx tsx test-remove-member.ts');
  console.log('\n');
  process.exit(0);
}

testRemoveMember();
