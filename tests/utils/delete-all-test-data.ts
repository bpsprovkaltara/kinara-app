import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { seedKategoriPekerjaan } from '../../prisma/seeds/kategori-pekerjaan';
import { TEST_DB_NAME_PATTERN } from './test-db';

/**
 * Hapus seluruh baris tabel aplikasi DB uji lalu seed ulang data referensi.
 *
 * Untuk test yang membuat data tanpa penanda test sehingga tidak tersentuh
 * `cleanupTestData` (mis. import KIPAPP), agar tidak bocor ke file test
 * berikutnya dalam run yang sama. Memakai DELETE, bukan TRUNCATE seperti global
 * setup: TRUNCATE membuat ulang file tiap tabel dan bisa >10 detik (melewati
 * hookTimeout), sedangkan tabel test kecil. Tabel yang masih dirujuk foreign key
 * dilewati lalu dicoba lagi sampai semua kosong. PostgreSQL membedakan
 * `foreign_key_violation` (23503) dan `restrict_violation` (23001); keduanya
 * harus di-retry. Menolak berjalan bila nama database koneksi tidak cocok
 * `^[a-z0-9_]+_test$`.
 */
export async function deleteAllTestData(prisma: PrismaClient): Promise<void> {
  const [{ name }] = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    'SELECT current_database() AS name',
  );
  if (!TEST_DB_NAME_PATTERN.test(name)) {
    throw new Error(`Menolak menghapus data di database selain DB uji *_test (terhubung ke: ${name})`);
  }

  await prisma.$executeRawUnsafe(`
    DO $$
    DECLARE remaining text[]; t text; progressed boolean;
    BEGIN
      SELECT array_agg(tablename::text) INTO remaining
        FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations';
      WHILE cardinality(remaining) > 0 LOOP
        progressed := false;
        FOREACH t IN ARRAY remaining LOOP
          BEGIN
            EXECUTE format('DELETE FROM %I', t);
            remaining := array_remove(remaining, t);
            progressed := true;
          EXCEPTION WHEN foreign_key_violation OR restrict_violation THEN NULL;
          END;
        END LOOP;
        IF NOT progressed THEN
          RAISE EXCEPTION 'Siklus foreign key, tabel tersisa: %', remaining;
        END IF;
      END LOOP;
    END $$;
  `);

  // Data referensi (idempotent) yang dibutuhkan test read-only.
  await seedKategoriPekerjaan(prisma);
}
