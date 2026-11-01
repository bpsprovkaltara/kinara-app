/**
 * Global setup Vitest: menyiapkan DB uji worktree ini (`kinara_<slug>_test`,
 * dibuat dari templat lewat `tests/utils/test-db.ts`), lalu data referensi
 * (lookup) yang dibutuhkan test read-only. Data referensi seperti
 * KategoriPekerjaan TIDAK ikut dibersihkan oleh `cleanupTestData` (yang hanya
 * menghapus baris ber-prefix test). Seed bersifat idempotent.
 *
 * Catatan: globalSetup berjalan di proses utama Vitest, bukan worker. URL DB
 * run dioper ke worker lewat `provide`; `tests/setup.ts` memasangnya sebagai
 * `DATABASE_URL` sebelum singleton Prisma dibuat.
 */
import type { TestProject } from 'vitest/node';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { seedKategoriPekerjaan } from '../prisma/seeds/kategori-pekerjaan';
import { seedTestAccounts } from '../prisma/seeds/test-accounts';
import { prepareLocalTestDatabase } from './utils/test-db';

declare module 'vitest' {
  export interface ProvidedContext {
    kinaraTestDatabaseUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const url = await prepareLocalTestDatabase();
  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL wajib diisi (env atau .env.test, tanpa nama DB) untuk suite integrasi; lihat docs/testing.md',
    );
  }
  project.provide('kinaraTestDatabaseUrl', url);

  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    // DB run baru dibuat dari templat, tetapi tetap kosongkan seluruh tabel
    // aplikasi supaya data yang mungkin ikut di templat tidak bocor ke test.
    // Aman karena nama DB sudah lolos guard `_test`. `_prisma_migrations` dikecualikan.
    const tables = await prisma.$queryRawUnsafe<Array<{ tablename: string }>>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );
    if (tables.length > 0) {
      const list = tables.map((t) => `"${t.tablename}"`).join(', ');
      await prisma.$executeRawUnsafe(
        `TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`,
      );
    }

    // Seed data referensi (idempotent) yang dibutuhkan test read-only.
    await seedKategoriPekerjaan(prisma);
    // Akun uji seragam untuk E2E dan test yang login; file yang memanggil
    // `deleteAllTestData` ikut menghapusnya.
    await seedTestAccounts(prisma);
  } finally {
    await prisma.$disconnect();
  }
}
