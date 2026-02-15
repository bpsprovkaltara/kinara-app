/**
 * Test script to verify pegawai data in database
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testPegawai() {
  console.log('🔍 Testing Pegawai data...\n');

  // Count total pegawai
  const total = await prisma.pegawai.count({
    where: { deletedAt: null }
  });
  console.log(`✅ Total pegawai (not deleted): ${total}\n`);

  // List all pegawai
  const pegawaiList = await prisma.pegawai.findMany({
    where: { deletedAt: null },
    include: {
      unitKerja: { select: { id: true, name: true, code: true } },
      user: { select: { id: true, email: true, name: true } },
    },
  });

  console.log('📋 Pegawai List:');
  pegawaiList.forEach((p, i) => {
    console.log(`\n${i + 1}. ${p.namaLengkap}`);
    console.log(`   NIP: ${p.nip}`);
    console.log(`   Email: ${p.email}`);
    console.log(`   Status: ${p.status}`);
    console.log(`   Jabatan: ${p.jabatan} (${p.jenisJabatan})`);
    console.log(`   Unit Kerja: ${p.unitKerja?.name || 'N/A'}`);
    console.log(`   User ID: ${p.userId}`);
  });

  // Check organization members with PPK/ADMIN_HR role
  console.log('\n\n🔍 Checking users with PPK/ADMIN_HR role...\n');
  const adminMembers = await prisma.organizationMember.findMany({
    where: {
      OR: [
        { role: 'PPK' },
        { role: 'ADMIN_HR' }
      ],
      deletedAt: null,
      isActive: true,
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
        }
      },
      organization: {
        select: {
          id: true,
          name: true,
        }
      }
    }
  });

  console.log(`✅ Total admin members: ${adminMembers.length}\n`);
  adminMembers.forEach((member, i) => {
    console.log(`${i + 1}. ${member.user.name} (${member.user.email})`);
    console.log(`   Role: ${member.role}`);
    console.log(`   Organization: ${member.organization.name}`);
    console.log(`   User ID: ${member.userId}`);
    console.log('');
  });

  await prisma.$disconnect();
}

testPegawai().catch((error) => {
  console.error('💥 Error:', error);
  process.exit(1);
});
