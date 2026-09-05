import { createPrismaClient } from './src/infrastructure/database/prisma/client';

const prisma = createPrismaClient();

async function main() {
  const anggotaId = '0b0be0ce-7e44-48c2-b0c6-f1f43f88c16c';
  
  console.log('\n='.repeat(60));
  console.log('Checking Anggota Status');
  console.log('='.repeat(60));
  console.log('Anggota ID:', anggotaId);
  console.log('');

  // Check the specific anggota
  const anggota = await prisma.anggotaTim.findUnique({
    where: { id: anggotaId },
    include: {
      tim: { select: { name: true } },
      pegawai: { select: { namaLengkap: true } },
    },
  });

  if (!anggota) {
    console.log('❌ Anggota not found in database');
    return;
  }

  console.log('✅ Found anggota:');
  console.log('   Name:', anggota.pegawai.namaLengkap);
  console.log('   Tim:', anggota.tim.name);
  console.log('   Is Ketua:', anggota.isKetua);
  console.log('   Created At:', anggota.createdAt);
  console.log('   Updated At:', anggota.updatedAt);
  console.log('   Deleted At:', anggota.deletedAt || 'NULL (not deleted)');
  console.log('');

  if (anggota.deletedAt) {
    console.log('⚠️  STATUS: SOFT DELETED');
    console.log('   This anggota should NOT appear in the list');
    console.log('');
    console.log('Options:');
    console.log('1. Restore: npx tsx check-anggota-status.ts restore');
    console.log('2. Hard delete: npx tsx check-anggota-status.ts delete');
  } else {
    console.log('✅ STATUS: ACTIVE');
    console.log('   This anggota should appear in the list');
  }
  console.log('');

  // Check all anggota in this tim
  const allAnggota = await prisma.anggotaTim.findMany({
    where: { timId: anggota.timId },
    include: {
      pegawai: { select: { namaLengkap: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  console.log(`All anggota in tim "${anggota.tim.name}":`);
  console.log('');
  allAnggota.forEach((a: (typeof allAnggota)[number], i: number) => {
    const status = a.deletedAt ? '❌ DELETED' : '✅ ACTIVE';
    console.log(`${i + 1}. ${a.pegawai.namaLengkap} - ${status}`);
    console.log(`   ID: ${a.id}`);
    console.log(`   Deleted At: ${a.deletedAt || 'NULL'}`);
    console.log('');
  });

  // Action
  const action = process.argv[2];
  if (action === 'restore') {
    console.log('🔄 Restoring anggota...');
    await prisma.anggotaTim.update({
      where: { id: anggotaId },
      data: { deletedAt: null },
    });
    console.log('✅ Restored successfully!');
  } else if (action === 'delete') {
    console.log('🗑️  Hard deleting anggota...');
    await prisma.anggotaTim.delete({
      where: { id: anggotaId },
    });
    console.log('✅ Hard deleted successfully!');
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
