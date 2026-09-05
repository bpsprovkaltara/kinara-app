/**
 * Modul: Composition: health.ts
 * Tanggung jawab: Probe kesiapan aplikasi untuk readiness endpoint.
 */

import { prisma } from '@/infrastructure/database/prisma/client';

/** Cek koneksi PostgreSQL; false bila database tidak merespons. */
export async function checkDatabaseReady(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
