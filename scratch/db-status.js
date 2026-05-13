const { PrismaClient } = require('../src/infrastructure/database/prisma/generated-client');

const prisma = new PrismaClient();

async function main() {
  console.log('--- DATABASE STATUS ---');
  
  const tables = [
    'pegawai',
    'user',
    'proyek',
    'rkKetua',
    'rkAnggota',
    'kegiatan',
    'kegiatanRKAnggota',
    'aktivitas',
    'tim'
  ];

  for (const table of tables) {
    try {
      const count = await prisma[table].count();
      console.log(`${table.padEnd(25)}: ${count} records`);
    } catch (e) {
      console.log(`${table.padEnd(25)}: Error or table not found`);
    }
  }

  console.log('\n--- RECENT AKTIVITAS ---');
  try {
    const recentAktivitas = await prisma.aktivitas.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        kegiatanRKAnggota: {
          include: {
            rkAnggota: true,
            kegiatan: true
          }
        }
      }
    });
    console.table(recentAktivitas.map(a => ({
      id: a.id.slice(0, 8),
      name: a.name,
      status: a.status,
      kegiatan: a.kegiatanRKAnggota?.kegiatan?.name || '-',
      rk_anggota: a.kegiatanRKAnggota?.rkAnggota?.name || '-'
    })));
  } catch (e) {
    console.log('Error fetching aktivitas:', e.message);
  }

  console.log('\n--- RECENT PROYEK ---');
  try {
    const recentProyek = await prisma.proyek.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' }
    });
    console.table(recentProyek.map(p => ({
      id: p.id.slice(0, 8),
      name: p.name,
      status: p.status
    })));
  } catch (e) {
    console.log('Error fetching proyek:', e.message);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
