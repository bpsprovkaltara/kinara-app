/**
 * Global setup Vitest: menyiapkan data referensi (lookup) di DB test sebelum
 * seluruh suite berjalan. Data referensi seperti KategoriPekerjaan dibutuhkan
 * oleh test read-only, tetapi TIDAK ikut dibersihkan oleh `cleanupTestData`
 * (yang hanya menghapus baris ber-prefix test). Seed bersifat idempotent.
 *
 * Catatan: globalSetup berjalan di proses utama Vitest, bukan worker, sehingga
 * `test.env` belum berlaku di sini. URL DB test dibaca langsung dari `.env.test`
 * agar seed mengenai `kinara_test`, bukan DB development.
 */
import path from 'path';
import fs from 'fs';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { seedKategoriPekerjaan } from '../prisma/seeds/kategori-pekerjaan';

function resolveTestDatabaseUrl(): string | undefined {
  const file = path.resolve(__dirname, '../.env.test');
  if (!fs.existsSync(file)) return process.env.DATABASE_URL;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const match = line.match(/^\s*DATABASE_URL\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[1].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  }
  return process.env.DATABASE_URL;
}

export default async function setup() {
  const url = resolveTestDatabaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL test wajib tersedia sebelum global setup');
  }

  const databaseName = decodeURIComponent(new URL(url).pathname.slice(1));
  if (databaseName !== 'kinara_test') {
    throw new Error(
      `Global setup menolak membersihkan database selain kinara_test (diterima: ${databaseName || 'tidak diketahui'})`,
    );
  }

  const prisma = new PrismaClient(url ? { datasourceUrl: url } : undefined);
  try {
    // Mulai dari kondisi bersih: kosongkan seluruh tabel aplikasi agar tidak ada
    // baris yatim (orphan) dari run sebelumnya yang gagal. Aman karena DB ini
    // khusus test (kinara_test). `_prisma_migrations` dikecualikan.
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
  } finally {
    await prisma.$disconnect();
  }
}
