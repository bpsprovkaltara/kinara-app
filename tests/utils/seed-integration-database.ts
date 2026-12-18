import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { seedKategoriPekerjaan } from '../../prisma/seeds/kategori-pekerjaan';
import { seedTestAccounts } from '../../prisma/seeds/test-accounts';
import { assertTestDatabaseName } from './test-db';

export async function seedIntegrationDatabase(url: string): Promise<void> {
  assertTestDatabaseName(new URL(url).pathname.slice(1));
  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    // Buang data aplikasi yang mungkin ikut tersalin dari templat.
    const tables = await prisma.$queryRawUnsafe<Array<{ tablename: string }>>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );
    if (tables.length > 0) {
      const list = tables.map(({ tablename }) => `"${tablename.replaceAll('"', '""')}"`).join(', ');
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
    }

    await seedKategoriPekerjaan(prisma);
    await seedTestAccounts(prisma);
  } finally {
    await prisma.$disconnect();
  }
}
