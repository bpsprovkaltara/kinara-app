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
import { recordTimMembershipChange } from "@/application/services/sync-api/tim-membership-change-writer";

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

  /**
   * Create a new anggota tim. Atomik dengan satu entri feed changes Sync
   * API TAMBAH (issue #56, jalur manual) — bila salah satu gagal, keduanya
   * rollback.
   */
  async create(data: CreateAnggotaTimDTO): Promise<AnggotaTim> {
    const result = await this.prisma.$transaction(async (tx) => {
      const created = await addTeamMembership(tx, data);
      await recordTimMembershipChange(tx, { changeType: 'TAMBAH', membership: created });
      return created;
    });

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

  /**
   * Update anggota tim (ubah peran/isKetua). Atomik dengan satu entri feed
   * changes Sync API UBAH_PERAN (issue #56, jalur manual).
   */
  async update(id: string, data: UpdateAnggotaTimDTO): Promise<AnggotaTim> {
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await changeTeamMembershipRole(tx, id, data.isKetua ?? false);
      await recordTimMembershipChange(tx, { changeType: 'UBAH_PERAN', membership: updated });
      return updated;
    });

    return this.toDomain(result);
  }

  /**
   * Ubah status lapangan + catatan, dan tulis ActivityLog, atomik (issue #54).
   * Atomik juga dengan satu entri feed changes Sync API UBAH_STATUS (issue #56).
   */
  async updateStatus(id: string, data: UpdateAnggotaTimStatusDTO): Promise<AnggotaTim> {
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await changeTeamMembershipStatus(tx, id, data);
      await recordTimMembershipChange(tx, { changeType: 'UBAH_STATUS', membership: updated });
      return updated;
    });

    return this.toDomain(result);
  }

  /**
   * Soft delete anggota tim. Atomik dengan satu entri feed changes Sync API
   * KELUAR (issue #56, jalur manual).
   */
  async softDelete(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const removed = await removeTeamMembership(tx, id);
      await recordTimMembershipChange(tx, { changeType: 'KELUAR', membership: removed });
    });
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
