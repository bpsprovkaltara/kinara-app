/**
 * Prisma Implementation: AnggotaTimRepository
 *
 * Implements the IAnggotaTimRepository interface using Prisma.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  IAnggotaTimRepository,
  CreateAnggotaTimDTO,
  UpdateAnggotaTimDTO,
  UpdateAnggotaTimStatusDTO,
  AnggotaTimFilters,
  AnggotaTimWithPegawaiView,
} from "@/core/repositories/IAnggotaTimRepository";
import { AnggotaTim } from "@/core/entities/AnggotaTim";
import {
  addTeamMembership,
  changeTeamMembershipRole,
  changeTeamMembershipStatus,
  removeTeamMembership,
} from "@/application/services/team-membership-writer";

export class PrismaAnggotaTimRepository implements IAnggotaTimRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Convert Prisma model to Domain Entity
   */
  private toDomain(data: any): AnggotaTim {
    return new AnggotaTim({
      id: data.id,
      timId: data.timId,
      pegawaiId: data.pegawaiId,
      isKetua: data.isKetua,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt || undefined, // Convert null to undefined
      tanggalMulai: data.tanggalMulai,
      tanggalSelesai: data.tanggalSelesai || undefined,
      sumber: data.sumber,
      status: data.status,
      catatan: data.catatan || undefined,
      statusDiubahOlehId: data.statusDiubahOlehId || undefined,
      statusDiubahPada: data.statusDiubahPada || undefined,
    });
  }

  async create(data: CreateAnggotaTimDTO): Promise<AnggotaTim> {
    const result = await addTeamMembership(this.prisma, data);

    return this.toDomain(result);
  }

  async findById(id: string): Promise<AnggotaTim | null> {
    const result = await this.prisma.anggotaTim.findFirst({
      where: {
        id,
        deletedAt: null, // Only find non-deleted records
      },
    });

    return result ? this.toDomain(result) : null;
  }

  /**
   * Termasuk baris yang sudah berakhir/dihapus (issue #54) — dipakai use case
   * ubah status agar bisa membedakan "tidak ditemukan" dari "sudah berakhir".
   */
  async findByIdIncludingDeleted(id: string): Promise<AnggotaTim | null> {
    const result = await this.prisma.anggotaTim.findUnique({ where: { id } });

    return result ? this.toDomain(result) : null;
  }

  async findByTimAndPegawai(
    timId: string,
    pegawaiId: string,
  ): Promise<AnggotaTim | null> {
    const result = await this.prisma.anggotaTim.findFirst({
      where: {
        timId,
        pegawaiId,
        deletedAt: null,
      },
    });

    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: AnggotaTimFilters): Promise<AnggotaTim[]> {
    const where: any = {};

    if (filters.timId) {
      where.timId = filters.timId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.anggotaTim.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateAnggotaTimDTO): Promise<AnggotaTim> {
    const result = await changeTeamMembershipRole(this.prisma, id, data.isKetua ?? false);

    return this.toDomain(result);
  }

  /** Ubah status lapangan + catatan, dan tulis ActivityLog, atomik (issue #54). */
  async updateStatus(id: string, data: UpdateAnggotaTimStatusDTO): Promise<AnggotaTim> {
    const result = await this.prisma.$transaction((tx) => changeTeamMembershipStatus(tx, id, data));

    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await removeTeamMembership(this.prisma, id);
  }

  async count(filters: AnggotaTimFilters): Promise<number> {
    const where: any = {};

    if (filters.timId) {
      where.timId = filters.timId;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.anggotaTim.count({
      where,
    });
  }

  /**
   * Ambil daftar anggota aktif pada tim beserta detail pegawai ringkas.
   * Query persis seperti query raw di route GET /tim/:id/anggota sebelum refactor.
   */
  async listByTimWithPegawai(timId: string): Promise<AnggotaTimWithPegawaiView[]> {
    const rows = await this.prisma.anggotaTim.findMany({
      where: {
        timId,
        deletedAt: null,
        pegawai: { status: 'AKTIF' },
      },
      include: {
        pegawai: {
          select: {
            id: true,
            nip: true,
            namaLengkap: true,
            jabatan: true,
          },
        },
      },
      orderBy: [{ isKetua: 'desc' }, { createdAt: 'asc' }],
    });

    return rows as AnggotaTimWithPegawaiView[];
  }

  /**
   * Riwayat anggota yang sudah keluar dari tim (issue #52): `deletedAt`
   * terisi. Tidak memfilter status pegawai — baris riwayat tetap tampil
   * walau pegawainya kemudian NON_AKTIF.
   */
  async listHistoryByTimWithPegawai(timId: string): Promise<AnggotaTimWithPegawaiView[]> {
    const rows = await this.prisma.anggotaTim.findMany({
      where: {
        timId,
        deletedAt: { not: null },
      },
      include: {
        pegawai: {
          select: {
            id: true,
            nip: true,
            namaLengkap: true,
            jabatan: true,
          },
        },
      },
      orderBy: [{ tanggalSelesai: 'desc' }],
    });

    return rows as AnggotaTimWithPegawaiView[];
  }
}
