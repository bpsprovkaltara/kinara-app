import type { StatusAktivitas } from '@/infrastructure/database/prisma/generated-client';
import { prisma } from '@/infrastructure/database/prisma/client';
import type {
  AktivitasQuickStatus,
  IAktivitasQuickStatusPort,
} from '@/core/use-cases/aktivitas/UpdateAktivitasQuickStatus';

/** Prisma adapter dengan compare-and-set untuk mencegah overwrite state workflow konkuren. */
export class PrismaAktivitasQuickStatusPort implements IAktivitasQuickStatusPort {
  async findStatus(id: string): Promise<string | null> {
    const row = await prisma.aktivitas.findFirst({
      where: { id, deletedAt: null },
      select: { status: true },
    });
    return row?.status ?? null;
  }

  async updateStatusIfCurrent(
    id: string,
    expectedStatus: string,
    targetStatus: AktivitasQuickStatus,
  ) {
    const update = await prisma.aktivitas.updateMany({
      where: {
        id,
        deletedAt: null,
        status: expectedStatus as StatusAktivitas,
      },
      data: { status: targetStatus },
    });
    if (update.count !== 1) return null;

    return { id, status: targetStatus };
  }
}
