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
import { seedIntegrationDatabase } from './utils/seed-integration-database';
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
  await seedIntegrationDatabase(url);
  project.provide('kinaraTestDatabaseUrl', url);
}
