import { PrismaClient } from '../src/infrastructure/database/prisma/generated-client/index.js';

const prisma = new PrismaClient();
console.log('Connecting to:', process.env.DATABASE_URL);

async function main() {
  console.log('--- Database Audit ---');
  try {
    const counts = {
      users: await prisma.user.count(),
      pegawai: await prisma.pegawai.count(),
      proyek: await prisma.proyek.count(),
      rkKetua: await prisma.rKKetua.count(),
      rkAnggota: await prisma.rKAnggota.count(),
      aktivitas: await prisma.aktivitas.count(),
      tim: await prisma.tim.count(),
      iku: await prisma.iKU.count(),
      periode: await prisma.periodeKinerja.count(),
    };

    console.log('Record Counts:');
    console.table(counts);

    if (counts.users === 0) {
      console.warn('WARNING: No users found in database!');
    }

    const activePeriode = await prisma.periodeKinerja.findFirst({
      where: { isActive: true }
    });
    console.log('Active Periode:', activePeriode ? activePeriode.name : 'NONE');

    const tables = await prisma.$queryRaw`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`;
    console.log('Public Tables:', tables);

  } catch (error) {
    console.error('ERROR connecting to database:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
