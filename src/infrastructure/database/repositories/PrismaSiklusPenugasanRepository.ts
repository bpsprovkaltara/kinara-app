/**
 * Modul: Repository: PrismaSiklusPenugasanRepository
 * Tanggung jawab: Implementasi Prisma untuk Siklus Penugasan Repository; filter soft delete.
 */

import {
  Prisma,
  PrismaClient,
  JenisSiklus,
  StatusSiklus,
} from '@/infrastructure/database/prisma/generated-client';
import {
  ISiklusPenugasanRepository,
  CreateSiklusDTO,
  SiklusFilters,
  CloseSiklusWithCarryOverResult,
} from '@/core/repositories/ISiklusPenugasanRepository';
import { SiklusPenugasan } from '@/core/entities/SiklusPenugasan';

export class PrismaSiklusPenugasanRepository implements ISiklusPenugasanRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(row: any): SiklusPenugasan {
    return new SiklusPenugasan({
      id: row.id,
      timId: row.timId,
      periodeKinerjaId: row.periodeKinerjaId,
      jenis: row.jenis,
      startDate: row.startDate,
      endDate: row.endDate,
      status: row.status,
      releaseDeadline: row.releaseDeadline,
      scheduledReleaseAt: row.scheduledReleaseAt,
      releasedAt: row.releasedAt,
      releasedById: row.releasedById,
      catatanPenutupan: row.catatanPenutupan,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
      tim: row.tim ? { id: row.tim.id, name: row.tim.name, isActive: row.tim.isActive } : undefined,
      aktivitasCount: row._count?.aktivitas,
    });
  }

  private buildWhere(filters?: SiklusFilters) {
    const where: any = {};
    if (!filters?.includeDeleted) where.deletedAt = null;
    if (filters?.timId) where.timId = filters.timId;
    if (filters?.timIds?.length) where.timId = { in: filters.timIds };
    if (filters?.jenis) where.jenis = filters.jenis as JenisSiklus;
    if (filters?.status) where.status = filters.status as StatusSiklus;
    if (filters?.periodeKinerjaId) where.periodeKinerjaId = filters.periodeKinerjaId;
    return where;
  }

  async create(data: CreateSiklusDTO): Promise<SiklusPenugasan> {
    const row = await this.prisma.siklusPenugasan.create({
      data: {
        timId: data.timId,
        periodeKinerjaId: data.periodeKinerjaId ?? null,
        jenis: data.jenis as JenisSiklus,
        startDate: data.startDate,
        endDate: data.endDate,
        releaseDeadline: data.releaseDeadline ?? null,
        status: 'DRAFT',
      },
      include: { tim: { select: { id: true, name: true } } },
    });
    return this.toDomain(row);
  }

  async findById(id: string): Promise<SiklusPenugasan | null> {
    const row = await this.prisma.siklusPenugasan.findUnique({
      where: { id },
      include: {
        tim: { select: { id: true, name: true } },
        _count: { select: { aktivitas: { where: { deletedAt: null } } } },
      },
    });
    return row && !row.deletedAt ? this.toDomain(row) : null;
  }

  async findAll(filters?: SiklusFilters): Promise<SiklusPenugasan[]> {
    const rows = await this.prisma.siklusPenugasan.findMany({
      where: this.buildWhere(filters),
      include: { tim: { select: { id: true, name: true } } },
      orderBy: { startDate: 'desc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async findOpenByTim(timId: string, jenis: string, startDate: Date): Promise<SiklusPenugasan | null> {
    // Hanya cari siklus yang belum ditutup — DITUTUP tidak menghalangi pembuatan siklus baru
    const row = await this.prisma.siklusPenugasan.findFirst({
      where: {
        timId,
        jenis: jenis as JenisSiklus,
        startDate,
        deletedAt: null,
        status: { in: ['DRAFT', 'DIRILIS', 'BERJALAN'] },
      },
    });
    return row ? this.toDomain(row) : null;
  }

  async save(entity: SiklusPenugasan): Promise<SiklusPenugasan> {
    const j = entity.toJSON();
    const row = await this.prisma.siklusPenugasan.update({
      where: { id: entity.id },
      data: {
        status: j.status as StatusSiklus,
        scheduledReleaseAt: j.scheduledReleaseAt ? new Date(j.scheduledReleaseAt) : null,
        releasedAt: j.releasedAt ? new Date(j.releasedAt) : null,
        releasedById: j.releasedById,
        catatanPenutupan: j.catatanPenutupan,
      },
      include: { tim: { select: { id: true, name: true } } },
    });
    return this.toDomain(row);
  }

  async releaseDraft(id: string, releasedById: string | null) {
    return this.prisma.$transaction(async (tx) => {
      const releasedAt = new Date();
      const update = await tx.siklusPenugasan.updateMany({
        where: { id, status: 'DRAFT', deletedAt: null },
        data: {
          status: 'DIRILIS',
          scheduledReleaseAt: null,
          releasedAt,
          releasedById,
        },
      });

      const row = await tx.siklusPenugasan.findFirst({
        where: { id, deletedAt: null },
        include: { tim: { select: { id: true, name: true } } },
      });
      return {
        siklus: row ? this.toDomain(row) : null,
        transitioned: update.count === 1,
      };
    });
  }

  async findDueScheduled(now: Date): Promise<SiklusPenugasan[]> {
    // Cari siklus DRAFT yang jadwal rilisnya sudah tiba
    const rows = await this.prisma.siklusPenugasan.findMany({
      where: {
        status: 'DRAFT' as StatusSiklus,
        scheduledReleaseAt: { lte: now },
        deletedAt: null,
      },
      include: { tim: { select: { id: true, name: true } } },
      orderBy: { scheduledReleaseAt: 'asc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async findEndedOpenCycles(today: Date, timId?: string): Promise<SiklusPenugasan[]> {
    // Siklus belum ditutup (termasuk DRAFT yang tak pernah dirilis) dengan endDate lewat
    const rows = await this.prisma.siklusPenugasan.findMany({
      where: {
        status: { in: ['DRAFT', 'DIRILIS', 'BERJALAN'] as StatusSiklus[] },
        endDate: { lt: today },
        deletedAt: null,
        ...(timId ? { timId } : {}),
      },
      include: { tim: { select: { id: true, name: true, isActive: true } } },
      orderBy: { endDate: 'asc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async count(filters?: SiklusFilters): Promise<number> {
    return this.prisma.siklusPenugasan.count({ where: this.buildWhere(filters) });
  }

  async findNextSiklus(timId: string, jenis: string, afterEndDate: Date): Promise<SiklusPenugasan | null> {
    const row = await this.prisma.siklusPenugasan.findFirst({
      where: {
        timId,
        jenis: jenis as JenisSiklus,
        startDate: { gt: afterEndDate },
        deletedAt: null,
        status: { in: ['DRAFT', 'DIRILIS', 'BERJALAN'] },
      },
      orderBy: { startDate: 'asc' },
    });
    return row ? this.toDomain(row) : null;
  }

  async closeWithCarryOver(
    siklusId: string,
    catatanPenutupan?: string,
  ): Promise<CloseSiklusWithCarryOverResult> {
    return this.prisma.$transaction(async (tx) => {
      const currentRow = await tx.siklusPenugasan.findFirst({
        where: { id: siklusId, deletedAt: null },
        include: { tim: { select: { id: true, name: true } } },
      });
      if (!currentRow) throw new Error('Siklus tidak ditemukan');

      const current = this.toDomain(currentRow);
      const closed = current.close(catatanPenutupan);
      const j = closed.toJSON();

      const incomplete = await tx.aktivitas.findMany({
        where: {
          siklusId,
          deletedAt: null,
          tipePeriode: 'PERIODIK',
          status: { notIn: ['DONE'] },
          // RK diarsipkan (PERLU_TAUTAN_ULANG) tidak boleh dibawa: auto-assess melewatinya
          // sehingga tak pernah DONE, dan carry-over akan mereset progres ke TODO (M2 §4.3/§5.3).
          rkAnggota: { deletedAt: null },
        },
        select: { id: true },
      });
      const incompleteIds = incomplete.map((a) => a.id);

      const next = incompleteIds.length
        ? await tx.siklusPenugasan.findFirst({
            where: {
              timId: current.timId,
              jenis: current.jenis as JenisSiklus,
              startDate: { gt: current.endDate },
              deletedAt: null,
              status: { in: ['DRAFT', 'DIRILIS', 'BERJALAN'] },
            },
            orderBy: { startDate: 'asc' },
            select: { id: true },
          })
        : null;

      let carryOverCount = 0;
      if (next && incompleteIds.length > 0) {
        // Update batch di dalam transaksi yang sama agar tidak ada siklus tertutup parsial.
        carryOverCount = await tx.$executeRaw`
          UPDATE aktivitas
          SET
            siklus_id = ${next.id},
            carry_over_count = carry_over_count + 1,
            original_due_date = COALESCE(original_due_date, due_date),
            status = 'TODO',
            updated_at = NOW()
          WHERE id IN (${Prisma.join(incompleteIds)})
            AND deleted_at IS NULL
        `;
      }

      const saved = await tx.siklusPenugasan.update({
        where: { id: current.id },
        data: {
          status: j.status as StatusSiklus,
          scheduledReleaseAt: j.scheduledReleaseAt ? new Date(j.scheduledReleaseAt) : null,
          releasedAt: j.releasedAt ? new Date(j.releasedAt) : null,
          releasedById: j.releasedById,
          catatanPenutupan: j.catatanPenutupan,
        },
        include: { tim: { select: { id: true, name: true } } },
      });

      return {
        siklus: this.toDomain(saved),
        carryOverCount,
        incompleteCount: incompleteIds.length,
      };
    });
  }
}
