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
import { NotFoundError } from '@/core/errors/domain-error';
import { addTeamMembership } from '@/application/services/team-membership-writer';
import { recordTimTeamChange } from '@/application/services/sync-api/tim-membership-change-writer';
import { lockTimRow } from '@/application/services/sync-api/tim-row-lock';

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
      kipappTimId: data.kipappTimId ?? null,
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

  /**
   * Update tim. Dibungkus transaksi karena perubahan nama/unit kerja/periode
   * (field konsumen-visible) atomik dengan satu entri feed changes Sync API
   * TIM_DIUBAH PER keanggotaan tim ini — aktif maupun berakhir (issue #58 AC1) — bila salah
   * satu gagal, keduanya rollback. `before`/`after` dibandingkan untuk
   * memastikan entri hanya ditulis bila field itu BENAR berubah (field lain
   * seperti description/isActive/ikuIds tidak memicu entri).
   *
   * Baris tim DIKUNCI dulu sebelum membaca `before` (urutan lock tim →
   * anggota → kursor, lihat `tim-row-lock.ts`): tanpa kunci, rename B yang
   * commit di antara baca-`before` dan tulis rename A membuat A membandingkan
   * dengan nilai basi — mis. A mengembalikan nama awal dan dianggap "tidak
   * berubah" padahal nama di database sudah diganti B, sehingga entri
   * perubahan hilang dan salinan konsumen menyimpang.
   *
   * Tim yang tidak ada atau sudah terhapus pada saat kunci didapat ditolak
   * `NotFoundError` (seperti `softDelete`/penulis keanggotaan).
   */
  async update(id: string, data: UpdateTimDTO): Promise<Tim> {
    const result = await this.prisma.$transaction(async (tx) => {
      // Pra-cek use case dibaca SEBELUM kunci: penghapus konkuren bisa commit di antaranya,
      // jadi keadaan terkini dari kunci yang menentukan (tim terhapus → 404, tanpa
      // rename dan tanpa TIM_DIUBAH sesudah TIM_DIHAPUS).
      const locked = await lockTimRow(tx, id, 'write');
      if (!locked || locked.deletedAt) throw new NotFoundError('Tim tidak ditemukan');
      const before = await tx.tim.findUniqueOrThrow({
        where: { id },
        select: { name: true, unitKerjaId: true, periodeId: true },
      });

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

      const updated = await tx.tim.update({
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

      // UpdateTimDTO hari ini hanya mengizinkan ubah name lewat jalur manual
      // (unitKerjaId/periodeId diisi lewat impor KIPAPP, lihat upsertTim di
      // kipapp-resolvers.ts) — perbandingan generik ketiga field tetap aman
      // dan otomatis berlaku bila field itu ditambah ke DTO ini nanti.
      const teamFieldsChanged =
        before.name !== updated.name ||
        before.unitKerjaId !== updated.unitKerjaId ||
        before.periodeId !== updated.periodeId;
      if (teamFieldsChanged) {
        await recordTimTeamChange(tx, { changeType: 'TIM_DIUBAH', timId: id });
      }

      return updated;
    });

    return this.toDomain(result);
  }

  /**
   * Soft delete tim. Atomik dengan satu entri feed changes Sync API
   * TIM_DIHAPUS PER keanggotaan tim ini — aktif maupun yang sudah berakhir
   * (issue #58 AC2, keputusan pengguna).
   *
   * Baris tim dikunci (`write`) lebih dulu: penghapus kedua yang menunggu
   * kunci itu melihat tim SUDAH terhapus dan berhenti tanpa menulis apa pun
   * (idempoten — tidak menimpa `deletedAt` dan tidak menggandakan TIM_DIHAPUS),
   * dan penulis keanggotaan yang menunggu kunci `share` melihat tim terhapus lalu
   * ditolak (lihat `PrismaAnggotaTimRepository`).
   */
  async softDelete(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const locked = await lockTimRow(tx, id, 'write');
      if (!locked) throw new NotFoundError('Tim tidak ditemukan');
      if (locked.deletedAt) return;
      await tx.tim.update({
        where: { id },
        data: {
          deletedAt: new Date(),
        },
      });
      await recordTimTeamChange(tx, { changeType: 'TIM_DIHAPUS', timId: id });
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
