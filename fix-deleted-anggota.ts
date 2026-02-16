/**
 * Script untuk fix anggota yang sudah di-soft delete
 *
 * Option 1: Restore anggota yang sudah dihapus (set deletedAt = NULL)
 * Option 2: Hard delete anggota yang sudah soft deleted
 *
 * Run: npx tsx fix-deleted-anggota.ts [restore|delete]
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const action = process.argv[2] || 'restore';

  console.log('\n='.repeat(60));
  console.log('Fix Deleted Anggota Script');
  console.log('='.repeat(60));
  console.log(`Action: ${action.toUpperCase()}\n`);

  // 1. Check for soft-deleted anggota
  const deletedAnggota = await prisma.anggotaTim.findMany({
    where: {
      deletedAt: { not: null },
    },
    include: {
      tim: { select: { name: true } },
      pegawai: { select: { namaLengkap: true } },
    },
  });

  console.log(`Found ${deletedAnggota.length} soft-deleted anggota:\n`);

  if (deletedAnggota.length === 0) {
    console.log('✅ No soft-deleted anggota found. Database is clean!\n');
    return;
  }

  deletedAnggota.forEach((anggota, i) => {
    console.log(`${i + 1}. ${anggota.pegawai.namaLengkap} @ ${anggota.tim.name}`);
    console.log(`   ID: ${anggota.id}`);
    console.log(`   Deleted at: ${anggota.deletedAt}`);
    console.log('');
  });

  if (action === 'restore') {
    console.log('🔄 RESTORING soft-deleted anggota...\n');

    const result = await prisma.anggotaTim.updateMany({
      where: {
        deletedAt: { not: null },
      },
      data: {
        deletedAt: null,
      },
    });

    console.log(`✅ SUCCESS: Restored ${result.count} anggota\n`);
    console.log('All anggota are now active again!\n');

  } else if (action === 'delete') {
    console.log('🗑️  HARD DELETING soft-deleted anggota...\n');

    const result = await prisma.anggotaTim.deleteMany({
      where: {
        deletedAt: { not: null },
      },
    });

    console.log(`✅ SUCCESS: Hard deleted ${result.count} anggota\n`);
    console.log('⚠️  These records are permanently removed from database!\n');

  } else {
    console.log('❌ Invalid action. Use "restore" or "delete"\n');
    console.log('Examples:');
    console.log('  npx tsx fix-deleted-anggota.ts restore');
    console.log('  npx tsx fix-deleted-anggota.ts delete\n');
  }
}

main()
  .catch((e) => {
    console.error('❌ Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
