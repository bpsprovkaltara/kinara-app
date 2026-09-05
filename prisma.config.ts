// Konfigurasi Prisma CLI — URL datasource & seed pindah ke sini di Prisma 7.
// Lihat https://pris.ly/prisma-config
import { defineConfig } from "prisma/config";

// Muat .env untuk dev lokal; di CI/produksi variabel disuntikkan runtime.
try {
  process.loadEnvFile();
} catch {
  // tanpa .env (CI/produksi): DATABASE_URL dari environment
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
