import type { IReleaseSiklusRecipientProvider } from '@/application/services/release-siklus-push-notifier';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

export class PrismaReleaseSiklusRecipientProvider implements IReleaseSiklusRecipientProvider {
  constructor(private readonly prisma: PrismaClient) {}

  async findReleaseRecipients(siklusId: string) {
    const siklus = await this.prisma.siklusPenugasan.findFirst({
      where: { id: siklusId, deletedAt: null },
      select: {
        timId: true,
        aktivitas: {
          where: { deletedAt: null },
          select: {
            rkAnggota: {
              select: {
                anggota: {
                  where: {
                    deletedAt: null,
                    pegawai: { status: 'AKTIF', deletedAt: null },
                  },
                  select: { pegawaiId: true },
                },
              },
            },
          },
        },
      },
    });
    if (!siklus) return null;

    return {
      timId: siklus.timId,
      pegawaiIds: [
        ...new Set(
          siklus.aktivitas.flatMap((aktivitas) =>
            aktivitas.rkAnggota?.anggota.map((anggota) => anggota.pegawaiId) ?? [],
          ),
        ),
      ],
    };
  }
}
