import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

const prisma = new PrismaClient();

async function main() {
  console.log('--- DATABASE STATUS ---');
  
  const tables = [
    'pegawai',
    'users',
    'proyek',
    'rk_ketua',
    'rk_anggota',
    'kegiatan',
    'kegiatan_rk_anggota',
    'aktivitas',
    'tim'
  ];

  for (const table of tables) {
    try {
      // @ts-ignore
      const count = await prisma[table].count();
      console.log(`${table.padEnd(25)}: ${count} records`);
    } catch (e) {
      // Try camelCase if snake_case fails
      const camelTable = table.replace(/_([a-z])/g, (g) => g[1].toUpperCase());
      try {
        // @ts-ignore
        const count = await prisma[camelTable].count();
        console.log(`${camelTable.padEnd(25)}: ${count} records`);
      } catch (err) {
        console.log(`${table.padEnd(25)}: Table not found or error`);
      }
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
    console.table(recentAktivitas.map((a: any) => ({
      id: a.id.slice(0, 8),
      name: a.name,
      status: a.status,
      kegiatan: a.kegiatanRKAnggota?.kegiatan?.name,
      rk_anggota: a.kegiatanRKAnggota?.rkAnggota?.name
    })));
  } catch (e) {
    console.log('Error fetching aktivitas:', (e as Error).message);
  }

  console.log('\n--- RECENT PROYEK ---');
  try {
    const recentProyek = await prisma.proyek.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' }
    });
    console.table(recentProyek.map((p: any) => ({
      id: p.id.slice(0, 8),
      name: p.name,
      status: p.status
    })));
  } catch (e) {
    console.log('Error fetching proyek:', (e as Error).message);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
