/**
 * Modul: Util: cron-advisory-lock.ts
 * Tanggung jawab: Helper anti-overlap untuk job cron berbasis advisory lock PostgreSQL.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

interface AdvisoryLockResult<T> {
  acquired: boolean;
  result?: T;
}

/**
 * Menahan transaction-level advisory lock selama callback berjalan.
 * Callback boleh memakai Prisma client lain; lock tetap aktif sampai transaksi helper selesai.
 */
export async function withCronAdvisoryLock<T>(
  prisma: PrismaClient,
  lockKey: number,
  callback: () => Promise<T>,
): Promise<AdvisoryLockResult<T>> {
  return prisma.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw<Array<{ locked: boolean }>>`
      SELECT pg_try_advisory_xact_lock(${lockKey}) AS locked
    `;
    if (!row?.locked) return { acquired: false };

    const result = await callback();
    return { acquired: true, result };
  });
}
