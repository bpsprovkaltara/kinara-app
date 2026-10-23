import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { seedKategoriPekerjaan } from '../../prisma/seeds/kategori-pekerjaan';

/**
 * Hapus seluruh baris tabel aplikasi `kinara_test` lalu seed ulang data referensi.
 *
 * Untuk test yang membuat data tanpa penanda test sehingga tidak tersentuh
 * `cleanupTestData` (mis. import KIPAPP), agar tidak bocor ke file test
 * berikutnya dalam run yang sama. Memakai DELETE, bukan TRUNCATE seperti global
 * setup: TRUNCATE membuat ulang file tiap tabel dan bisa >10 detik (melewati
 * hookTimeout), sedangkan tabel test kecil. Tabel yang masih dirujuk foreign key
 * dilewati lalu dicoba lagi sampai semua kosong. Menolak berjalan bila koneksi
 * tidak mengarah ke database bernama persis `kinara_test`.
 */
export async function deleteAllTestData(prisma: PrismaClient): Promise<void> {
  const [{ name }] = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    'SELECT current_database() AS name',
  );
  if (name !== 'kinara_test') {
    throw new Error(`Menolak menghapus data di database selain kinara_test (terhubung ke: ${name})`);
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
          EXCEPTION WHEN foreign_key_violation THEN NULL;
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
