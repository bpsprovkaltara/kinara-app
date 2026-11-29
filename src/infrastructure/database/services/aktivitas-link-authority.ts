/**
 * Modul: Infrastructure: aktivitas-link-authority.ts
 * Tanggung jawab: Cek ketua tim RK dan keanggotaan pemilik yang masih berjalan.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { IAktivitasLinkAuthority } from '@/core/ports/AktivitasLinkAuthority';

export class PrismaAktivitasLinkAuthority implements IAktivitasLinkAuthority {
  constructor(private prisma: PrismaClient) {}

  async ketuaMayLink(
    actorPegawaiId: string,
    ownerPegawaiId: string,
    rkAnggotaId: string,
  ): Promise<boolean> {
    const rk = await this.prisma.rKAnggota.findFirst({
      where: { id: rkAnggotaId, deletedAt: null },
      select: { proyek: { select: { rkKetua: { select: { timId: true } } } } },
    });
    const timId = rk?.proyek?.rkKetua?.timId;
    if (!timId) return false;

    const ketua = await this.prisma.anggotaTim.findFirst({
      where: {
        timId,
        pegawaiId: actorPegawaiId,
        isKetua: true,
        deletedAt: null,
        tim: { deletedAt: null },
      },
      select: { id: true },
    });
    if (!ketua) return false;

    const member = await this.prisma.anggotaTim.findFirst({
      where: { timId, pegawaiId: ownerPegawaiId, deletedAt: null },
      select: { id: true },
    });
    return member !== null;
  }
}
