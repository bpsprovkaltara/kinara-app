/**
 * Prisma Implementation: PenugasanTargetRepository
 *
 * Implementasi IPenugasanTargetRepository menggunakan Prisma.
 * Mengelola koordinasi target Tim Prov → Tim Kab/Kota.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  IPenugasanTargetRepository,
  CreatePenugasanTargetDTO,
  UpdatePenugasanTargetDTO,
  PenugasanTargetFilters,
} from '@/core/repositories/IPenugasanTargetRepository';
import { PenugasanTarget } from '@/core/entities/PenugasanTarget';

export class PrismaPenugasanTargetRepository implements IPenugasanTargetRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): PenugasanTarget {
    return new PenugasanTarget({
      id: data.id,
      sumberTimId: data.sumberTimId,
      targetTimId: data.targetTimId,
      ikuId: data.ikuId ?? undefined,
      rkKetuaSumberId: data.rkKetuaSumberId ?? undefined,
      judul: data.judul,
      deskripsi: data.deskripsi ?? undefined,
      targetNilai: data.targetNilai != null ? Number(data.targetNilai) : undefined,
      satuan: data.satuan ?? undefined,
      dueDate: data.dueDate ?? undefined,
      status: data.status,
      targetUsulan: data.targetUsulan != null ? Number(data.targetUsulan) : undefined,
      assignedById: data.assignedById,
      approvedById: data.approvedById ?? undefined,
      approvedAt: data.approvedAt ?? undefined,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt ?? undefined,
    });
  }

  async create(data: CreatePenugasanTargetDTO): Promise<PenugasanTarget> {
    const result = await this.prisma.penugasanTarget.create({
      data: {
        sumberTimId: data.sumberTimId,
        targetTimId: data.targetTimId,
        ikuId: data.ikuId,
        rkKetuaSumberId: data.rkKetuaSumberId,
        judul: data.judul,
        deskripsi: data.deskripsi,
        targetNilai: data.targetNilai,
        satuan: data.satuan as any,
        dueDate: data.dueDate,
        status: 'DITUGASKAN',
        assignedById: data.assignedById,
      },
    });
    return this.toDomain(result);
  }

  /** Soft-delete: jangan kembalikan baris yang sudah dihapus. */
  async findById(id: string): Promise<PenugasanTarget | null> {
    const result = await this.prisma.penugasanTarget.findFirst({
      where: { id, deletedAt: null },
    });
    return result ? this.toDomain(result) : null;
  }

  /**
   * Bangun klausa `where` bersama untuk findAll & count.
   *
   * Penting (keamanan): bila `allowedTimIds` di-set, hasil dibatasi hanya pada
   * penugasan yang menyentuh tim aktor (sumber ATAU target). Filter eksplisit
   * `sumberTimId`/`targetTimId` dari query tetap di-AND-kan, sehingga ID di luar
   * scope aktor menghasilkan nol baris (bukan kebocoran data milik tim lain).
   */
  private buildWhere(filters?: PenugasanTargetFilters): any {
    const where: any = {};

    if (filters?.sumberTimId) {
      where.sumberTimId = filters.sumberTimId;
    }
    if (filters?.targetTimId) {
      where.targetTimId = filters.targetTimId;
    }
    if (filters?.status) {
      where.status = filters.status;
    }
    if (!filters?.includeDeleted) {
      where.deletedAt = null;
    }
    if (filters?.allowedTimIds) {
      // Scope wajib dari route: tim aktor sebagai sumber atau target.
      // Array kosong → kondisi yang tak pernah match (tanpa akses).
      where.OR = [
        { sumberTimId: { in: filters.allowedTimIds } },
        { targetTimId: { in: filters.allowedTimIds } },
      ];
    }

    return where;
  }

  async findAll(filters?: PenugasanTargetFilters): Promise<PenugasanTarget[]> {
    const where = this.buildWhere(filters);

    const page = filters?.page || 1;
    const limit = filters?.limit || 20;

    const results = await this.prisma.penugasanTarget.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdatePenugasanTargetDTO): Promise<PenugasanTarget> {
    const updateData: any = {};

    if (data.judul !== undefined) updateData.judul = data.judul;
    if (data.deskripsi !== undefined) updateData.deskripsi = data.deskripsi;
    if (data.targetNilai !== undefined) updateData.targetNilai = data.targetNilai;
    if (data.satuan !== undefined) updateData.satuan = data.satuan;
    if (data.dueDate !== undefined) updateData.dueDate = data.dueDate;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.targetUsulan !== undefined) updateData.targetUsulan = data.targetUsulan;
    if (data.approvedById !== undefined) updateData.approvedById = data.approvedById;
    if (data.approvedAt !== undefined) updateData.approvedAt = data.approvedAt;

    const result = await this.prisma.penugasanTarget.update({
      where: { id },
      data: updateData,
    });
    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.penugasanTarget.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async count(filters?: PenugasanTargetFilters): Promise<number> {
    const where = this.buildWhere(filters);
    return this.prisma.penugasanTarget.count({ where });
  }
}
