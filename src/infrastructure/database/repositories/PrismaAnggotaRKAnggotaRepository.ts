/**
 * Modul: Repository: PrismaAnggotaRKAnggotaRepository
 * Tanggung jawab: Implementasi Prisma untuk Anggota RKAnggota Repository; filter soft delete.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  IAnggotaRKAnggotaRepository,
  AddAnggotaRKAnggotaDTO,
} from '@/core/repositories/IAnggotaRKAnggotaRepository';
import { AnggotaRKAnggota } from '@/core/entities/AnggotaRKAnggota';
import { recordWhatsappMessages } from '@/infrastructure/database/services/whatsapp-outbox';

export class PrismaAnggotaRKAnggotaRepository implements IAnggotaRKAnggotaRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): AnggotaRKAnggota {
    return new AnggotaRKAnggota({
      id: data.id,
      rkAnggotaId: data.rkAnggotaId,
      pegawaiId: data.pegawaiId,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
      pegawai: data.pegawai
        ? { id: data.pegawai.id, namaLengkap: data.pegawai.namaLengkap, nip: data.pegawai.nip }
        : undefined,
    });
  }

  async add(data: AddAnggotaRKAnggotaDTO) {
    const requestedIds = [...new Set(data.pegawaiIds)];
    const addedPegawaiIds = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.anggotaRKAnggota.findMany({
        where: {
          rkAnggotaId: data.rkAnggotaId,
          deletedAt: null,
          pegawaiId: { in: requestedIds },
        },
        select: { pegawaiId: true },
      });
      const existingIds = new Set(existing.map((entry) => entry.pegawaiId));
      const toAdd = requestedIds.filter((id) => !existingIds.has(id));

      if (toAdd.length > 0) {
        await tx.anggotaRKAnggota.createMany({
          data: toAdd.map((pegawaiId) => ({ rkAnggotaId: data.rkAnggotaId, pegawaiId })),
          skipDuplicates: true,
        });
        await recordWhatsappMessages(tx, 'PENUGASAN_BARU', toAdd);
      }
      return toAdd;
    });

    return { anggota: await this.list(data.rkAnggotaId), addedPegawaiIds };
  }

  async remove(rkAnggotaId: string, pegawaiId: string): Promise<void> {
    await this.prisma.anggotaRKAnggota.updateMany({
      where: { rkAnggotaId, pegawaiId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  }

  async list(rkAnggotaId: string): Promise<AnggotaRKAnggota[]> {
    const rows = await this.prisma.anggotaRKAnggota.findMany({
      where: { rkAnggotaId, deletedAt: null },
      include: {
        pegawai: { select: { id: true, namaLengkap: true, nip: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async exists(rkAnggotaId: string, pegawaiId: string): Promise<boolean> {
    const count = await this.prisma.anggotaRKAnggota.count({
      where: { rkAnggotaId, pegawaiId, deletedAt: null },
    });
    return count > 0;
  }
}
