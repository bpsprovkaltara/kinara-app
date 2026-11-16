/**
 * Prisma Implementation: TimRepository
 *
 * Implements the ITimRepository interface using Prisma.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  ITimRepository,
  CreateTimDTO,
  UpdateTimDTO,
  TimFilters,
} from '@/core/repositories/ITimRepository';
import { Tim } from '@/core/entities/Tim';
import { addTeamMembership } from '@/application/services/team-membership-writer';

export class PrismaTimRepository implements ITimRepository {
  constructor(private prisma: PrismaClient) { }

  private toDomain(data: any): Tim {
    return new Tim({
      id: data.id,
      name: data.name,
      description: data.description,
      isActive: data.isActive,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
      anggota: data.anggota,
      iku: data.iku,
    });
  }

  async create(data: CreateTimDTO): Promise<Tim> {
    const result = await this.prisma.$transaction(async (tx) => {
      const tim = await tx.tim.create({
        data: {
          name: data.name,
          description: data.description,
          isActive: data.isActive ?? true,
          iku: {
            connect: data.ikuIds.map((id) => ({ id })),
          },
        },
      });

      // Ketua jadi anggota pertama lewat pintu tulis keanggotaan bersama
      // (satu-satunya tempat yang menulis AnggotaTim), supaya konsisten
      // dengan tambah-anggota lewat use case tim dan impor KIPAPP.
      await addTeamMembership(tx, {
        timId: tim.id,
        pegawaiId: data.ketuaPegawaiId,
        isKetua: true,
      });

      await tx.pegawai.update({
        where: { id: data.ketuaPegawaiId },
        data: { role: 'ATASAN' },
      });

      return tx.tim.findUniqueOrThrow({
        where: { id: tim.id },
        include: {
          anggota: {
            where: { deletedAt: null },
            include: {
              pegawai: {
                select: {
                  id: true,
                  namaLengkap: true,
                  nip: true,
                  jabatan: true,
                  status: true,
                },
              },
            },
          },
        },
      });
    });

    return this.toDomain(result);
  }

  /** Soft-delete: jangan kembalikan baris yang sudah dihapus. */
  async findById(id: string): Promise<Tim | null> {
    const result = await this.prisma.tim.findFirst({
      where: { id, deletedAt: null },
      include: {
        anggota: {
          where: { deletedAt: null },
          include: {
            pegawai: {
              select: {
                id: true,
                namaLengkap: true,
                nip: true,
                jabatan: true,
                status: true,
              },
            },
          },
        },
        iku: {
          select: { id: true, code: true, name: true }
        }
      },
    });

    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: TimFilters): Promise<Tim[]> {
    const where: any = {};

    if (filters.name) {
      where.name = {
        contains: filters.name,
        mode: 'insensitive',
      };
    }

    if (filters.unitKerjaId) {
      where.unitKerjaId = filters.unitKerjaId;
    }

    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }

    if (filters.anggotaPegawaiId) {
      where.AND = [
        ...(where.AND ?? []),
        { anggota: { some: { pegawaiId: filters.anggotaPegawaiId, deletedAt: null } } },
      ];
    }

    if (filters.ketuaPegawaiId) {
      where.AND = [
        ...(where.AND ?? []),
        {
          anggota: {
            some: { pegawaiId: filters.ketuaPegawaiId, isKetua: true, deletedAt: null },
          },
        },
      ];
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.tim.findMany({
      where,
      include: {
        anggota: {
          where: { 
            deletedAt: null,
            pegawai: { status: 'AKTIF' }
          },
          include: {
            pegawai: {
              select: {
                id: true,
                namaLengkap: true,
                nip: true,
                jabatan: true,
                status: true,
              },
            },
          },
        },
        iku: {
          select: { id: true, code: true, name: true }
        }
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateTimDTO): Promise<Tim> {
    const updateData: any = {
      name: data.name,
      description: data.description,
      isActive: data.isActive,
    };

    if (data.ikuIds !== undefined) {
      updateData.iku = {
        set: data.ikuIds.map(id => ({ id }))
      };
    }

    const result = await this.prisma.tim.update({
      where: { id },
      data: updateData,
      include: {
        anggota: {
          where: { deletedAt: null },
          include: {
            pegawai: {
              select: {
                id: true,
                namaLengkap: true,
                nip: true,
                jabatan: true,
                status: true,
              },
            },
          },
        },
        iku: {
          select: { id: true, code: true, name: true }
        }
      },
    });

    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.tim.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  async restore(id: string): Promise<Tim> {
    const result = await this.prisma.tim.update({
      where: { id },
      data: {
        deletedAt: null,
      },
      include: {
        anggota: {
          where: { deletedAt: null },
          include: {
            pegawai: {
              select: {
                id: true,
                namaLengkap: true,
                nip: true,
                jabatan: true,
                status: true,
              },
            },
          },
        },
      },
    });

    return this.toDomain(result);
  }

  async count(filters: TimFilters): Promise<number> {
    const where: any = {};

    if (filters.name) {
      where.name = {
        contains: filters.name,
        mode: 'insensitive',
      };
    }

    if (filters.unitKerjaId) {
      where.unitKerjaId = filters.unitKerjaId;
    }

    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }

    if (filters.anggotaPegawaiId) {
      where.AND = [
        ...(where.AND ?? []),
        { anggota: { some: { pegawaiId: filters.anggotaPegawaiId, deletedAt: null } } },
      ];
    }

    if (filters.ketuaPegawaiId) {
      where.AND = [
        ...(where.AND ?? []),
        {
          anggota: {
            some: { pegawaiId: filters.ketuaPegawaiId, isKetua: true, deletedAt: null },
          },
        },
      ];
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.tim.count({
      where,
    });
  }
}
