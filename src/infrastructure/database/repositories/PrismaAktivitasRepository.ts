/**
 * Modul: Repository: PrismaAktivitasRepository
 * Tanggung jawab: Implementasi Prisma untuk Aktivitas Repository; filter soft delete.
 */

import {
  Prisma,
  PrismaClient,
  StatusAktivitas,
  JenisAktivitas,
  SatuanTarget,
  OriginAktivitas,
  ApprovalStatus,
  TipePeriode,
  RentangNilaiAktivitas,
} from '@/infrastructure/database/prisma/generated-client';
import {
  IAktivitasRepository,
  CreateAktivitasDTO,
  UpdateAktivitasDTO,
  AktivitasFilters,
} from '@/core/repositories/IAktivitasRepository';
import { Aktivitas } from '@/core/entities/Aktivitas';

const aktivitasInclude = {
  rkAnggota: {
    include: {
      anggota: {
        include: {
          pegawai: { select: { id: true, namaLengkap: true, nip: true } },
        },
      },
    },
  },
  kegiatan: {
    select: { id: true, code: true, name: true, proyekId: true },
  },
} as const;

export class PrismaAktivitasRepository implements IAktivitasRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): Aktivitas {
    return new Aktivitas({
      id: data.id,
      rkAnggotaId: data.rkAnggotaId,
      kegiatanId: data.kegiatanId,
      siklusId: data.siklusId,
      kategoriPekerjaanId: data.kategoriPekerjaanId,
      origin: data.origin,
      approvalStatus: data.approvalStatus,
      tipePeriode: data.tipePeriode,
      carryOverCount: data.carryOverCount,
      originalDueDate: data.originalDueDate,
      code: data.code,
      name: data.name,
      description: data.description,
      status: data.status,
      output: data.output ?? undefined,
      jumlahTarget: data.jumlahTarget ? Number(data.jumlahTarget) : undefined,
      satuanTarget: data.satuanTarget ?? undefined,
      buktiUrl: data.buktiUrl ?? undefined,
      buktiFilePath: data.buktiFilePath ?? undefined,
      startDate: data.startDate ?? undefined,
      dueDate: data.dueDate ?? undefined,
      completedAt: data.completedAt ?? undefined,
      rentangNilai: data.rentangNilai ?? undefined,
      dinilaiById: data.dinilaiById ?? undefined,
      dinilaiAt: data.dinilaiAt ?? undefined,
      submittedForReviewAt: data.submittedForReviewAt ?? undefined,
      reviewedByKetuaAt: data.reviewedByKetuaAt ?? undefined,
      autoAssessedAt: data.autoAssessedAt ?? undefined,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
      rkAnggota: data.rkAnggota
        ? {
            id: data.rkAnggota.id,
            code: data.rkAnggota.code,
            name: data.rkAnggota.name,
            proyekId: data.rkAnggota.proyekId,
            anggota: data.rkAnggota.anggota.map((a: any) => ({
              pegawai: a.pegawai,
            })),
          }
        : undefined,
      kegiatan: data.kegiatan ?? undefined,
    });
  }

  async assertKegiatanProyekMatch(
    rkAnggotaId: string,
    kegiatanId: string,
  ): Promise<boolean> {
    const [rk, kegiatan] = await Promise.all([
      this.prisma.rKAnggota.findFirst({
        where: { id: rkAnggotaId, deletedAt: null },
        select: { proyekId: true },
      }),
      this.prisma.kegiatan.findFirst({
        where: { id: kegiatanId, deletedAt: null },
        select: { proyekId: true },
      }),
    ]);
    if (!rk || !kegiatan) return false;
    return rk.proyekId === kegiatan.proyekId;
  }

  async create(data: CreateAktivitasDTO): Promise<Aktivitas> {
    const code =
      data.code || (await this.generateNextCode(data.rkAnggotaId, data.kegiatanId));
    const result = await this.prisma.aktivitas.create({
      data: {
        rkAnggotaId: data.rkAnggotaId,
        kegiatanId: data.kegiatanId ?? null,
        siklusId: data.siklusId ?? null,
        kategoriPekerjaanId: data.kategoriPekerjaanId ?? null,
        code,
        name: data.name,
        description: data.description,
        status: (data.status || 'TODO') as StatusAktivitas,
        origin: (data.origin || 'TOP_DOWN') as OriginAktivitas,
        approvalStatus: data.approvalStatus as ApprovalStatus | undefined,
        tipePeriode: (data.tipePeriode || 'PERIODIK') as TipePeriode,
        output: data.output as JenisAktivitas | undefined,
        jumlahTarget: data.jumlahTarget,
        satuanTarget: data.satuanTarget as SatuanTarget | undefined,
        buktiUrl: data.buktiUrl || null,
        buktiFilePath: data.buktiFilePath || null,
        startDate: data.startDate,
        dueDate: data.dueDate,
        sortOrder: data.sortOrder,
      },
      include: aktivitasInclude,
    });
    return this.toDomain(result);
  }

  async createMany(data: CreateAktivitasDTO[]): Promise<Aktivitas[]> {
    const results = await this.prisma.$transaction(async (tx) => {
      const created: any[] = [];
      for (const item of data) {
        const code =
          item.code ||
          (await this.generateNextCodeForTx(tx, item.rkAnggotaId, item.kegiatanId));
        const r = await tx.aktivitas.create({
          data: {
            rkAnggotaId: item.rkAnggotaId,
            kegiatanId: item.kegiatanId ?? null,
            siklusId: item.siklusId ?? null,
            kategoriPekerjaanId: item.kategoriPekerjaanId ?? null,
            code,
            name: item.name,
            description: item.description,
            status: (item.status || 'TODO') as StatusAktivitas,
            origin: (item.origin || 'TOP_DOWN') as OriginAktivitas,
            approvalStatus: item.approvalStatus as ApprovalStatus | undefined,
            tipePeriode: (item.tipePeriode || 'PERIODIK') as TipePeriode,
            output: item.output as JenisAktivitas | undefined,
            jumlahTarget: item.jumlahTarget,
            satuanTarget: item.satuanTarget as SatuanTarget | undefined,
            buktiUrl: item.buktiUrl || null,
            buktiFilePath: item.buktiFilePath || null,
            startDate: item.startDate,
            dueDate: item.dueDate,
            sortOrder: item.sortOrder,
          },
          include: aktivitasInclude,
        });
        created.push(r);
      }
      return created;
    });
    return results.map((r: any) => this.toDomain(r));
  }

  private async generateNextCodeForTx(
    tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
    rkAnggotaId: string,
    kegiatanId?: string | null,
  ): Promise<string> {
    const prefix = 'AKT';
    const [row] = kegiatanId
      ? await tx.$queryRaw<Array<{ max_number: number | null }>>`
          SELECT MAX((substring(code FROM '^AKT-([0-9]+)$'))::int) AS max_number
          FROM aktivitas
          WHERE rk_anggota_id = ${rkAnggotaId}
            AND kegiatan_id = ${kegiatanId}
            AND deleted_at IS NULL
            AND code ~ '^AKT-[0-9]+$'
        `
      : await tx.$queryRaw<Array<{ max_number: number | null }>>`
          SELECT MAX((substring(code FROM '^AKT-([0-9]+)$'))::int) AS max_number
          FROM aktivitas
          WHERE rk_anggota_id = ${rkAnggotaId}
            AND kegiatan_id IS NULL
            AND deleted_at IS NULL
            AND code ~ '^AKT-[0-9]+$'
        `;
    const max = row?.max_number ?? 0;
    return `${prefix}-${(max + 1).toString().padStart(2, '0')}`;
  }

  async findById(id: string): Promise<Aktivitas | null> {
    const r = await this.prisma.aktivitas.findUnique({
      where: { id },
      include: aktivitasInclude,
    });
    return r ? this.toDomain(r) : null;
  }

  async findByIdInScope(
    id: string,
    scope: Prisma.AktivitasWhereInput,
  ): Promise<Aktivitas | null> {
    const r = await this.prisma.aktivitas.findFirst({
      where: {
        AND: [{ id, deletedAt: null }, scope],
      },
      include: aktivitasInclude,
    });
    return r ? this.toDomain(r) : null;
  }

  async findAll(filters: AktivitasFilters = {}): Promise<Aktivitas[]> {
    const where: any = {};
    if (filters.rkAnggotaId) where.rkAnggotaId = filters.rkAnggotaId;
    if (filters.kegiatanId) where.kegiatanId = filters.kegiatanId;
    if (filters.siklusId) where.siklusId = filters.siklusId;
    if (filters.status) where.status = filters.status;
    if (filters.approvalStatus) where.approvalStatus = filters.approvalStatus;
    if (filters.origin) where.origin = filters.origin;
    if (!filters.includeDeleted) where.deletedAt = null;

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.aktivitas.findMany({
      where,
      include: aktivitasInclude,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return results.map((r: any) => this.toDomain(r));
  }

  async update(id: string, data: UpdateAktivitasDTO): Promise<Aktivitas> {
    const updateData: any = {};
    if (data.code !== undefined) updateData.code = data.code;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.status !== undefined) updateData.status = data.status as StatusAktivitas;
    if (data.output !== undefined)
      updateData.output = data.output as JenisAktivitas | null;
    if (data.jumlahTarget !== undefined) updateData.jumlahTarget = data.jumlahTarget;
    if (data.satuanTarget !== undefined)
      updateData.satuanTarget = data.satuanTarget as SatuanTarget | null;
    if (data.buktiUrl !== undefined) updateData.buktiUrl = data.buktiUrl || null;
    if (data.buktiFilePath !== undefined) updateData.buktiFilePath = data.buktiFilePath || null;
    if (data.startDate !== undefined) updateData.startDate = data.startDate;
    if (data.dueDate !== undefined) updateData.dueDate = data.dueDate;
    if (data.completedAt !== undefined) updateData.completedAt = data.completedAt;
    if (data.rentangNilai !== undefined)
      updateData.rentangNilai = data.rentangNilai as RentangNilaiAktivitas | null;
    if (data.dinilaiById !== undefined) updateData.dinilaiById = data.dinilaiById;
    if (data.dinilaiAt !== undefined) updateData.dinilaiAt = data.dinilaiAt;
    if (data.submittedForReviewAt !== undefined) updateData.submittedForReviewAt = data.submittedForReviewAt;
    if (data.reviewedByKetuaAt !== undefined) updateData.reviewedByKetuaAt = data.reviewedByKetuaAt;
    if (data.autoAssessedAt !== undefined) updateData.autoAssessedAt = data.autoAssessedAt;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
    if (data.kegiatanId !== undefined) updateData.kegiatanId = data.kegiatanId;
    if (data.siklusId !== undefined) updateData.siklusId = data.siklusId;
    if (data.kategoriPekerjaanId !== undefined) updateData.kategoriPekerjaanId = data.kategoriPekerjaanId;
    if (data.approvalStatus !== undefined) updateData.approvalStatus = data.approvalStatus as ApprovalStatus | null;
    if (data.approvedById !== undefined) updateData.approvedById = data.approvedById;
    if (data.approvedAt !== undefined) updateData.approvedAt = data.approvedAt;
    if (data.rejectionReason !== undefined) updateData.rejectionReason = data.rejectionReason;
    if (data.carryOverFromId !== undefined) updateData.carryOverFromId = data.carryOverFromId;
    if (data.carryOverCount !== undefined) updateData.carryOverCount = data.carryOverCount;
    if (data.originalDueDate !== undefined) updateData.originalDueDate = data.originalDueDate;

    const r = await this.prisma.aktivitas.update({
      where: { id },
      data: updateData,
      include: aktivitasInclude,
    });
    return this.toDomain(r);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.aktivitas.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<Aktivitas> {
    const r = await this.prisma.aktivitas.update({
      where: { id },
      data: { deletedAt: null },
      include: aktivitasInclude,
    });
    return this.toDomain(r);
  }

  async codeExists(
    rkAnggotaId: string,
    kegiatanId: string | null | undefined,
    code: string,
    excludeId?: string,
  ): Promise<boolean> {
    const where: any = {
      rkAnggotaId,
      kegiatanId: kegiatanId ?? null,
      code,
      deletedAt: null,
    };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.aktivitas.count({ where });
    return count > 0;
  }

  async generateNextCode(
    rkAnggotaId: string,
    kegiatanId?: string | null,
  ): Promise<string> {
    const prefix = 'AKT';
    const [row] = kegiatanId
      ? await this.prisma.$queryRaw<Array<{ max_number: number | null }>>`
          SELECT MAX((substring(code FROM '^AKT-([0-9]+)$'))::int) AS max_number
          FROM aktivitas
          WHERE rk_anggota_id = ${rkAnggotaId}
            AND kegiatan_id = ${kegiatanId}
            AND deleted_at IS NULL
            AND code ~ '^AKT-[0-9]+$'
        `
      : await this.prisma.$queryRaw<Array<{ max_number: number | null }>>`
          SELECT MAX((substring(code FROM '^AKT-([0-9]+)$'))::int) AS max_number
          FROM aktivitas
          WHERE rk_anggota_id = ${rkAnggotaId}
            AND kegiatan_id IS NULL
            AND deleted_at IS NULL
            AND code ~ '^AKT-[0-9]+$'
        `;
    const max = row?.max_number ?? 0;
    return `${prefix}-${(max + 1).toString().padStart(2, '0')}`;
  }

  async count(filters: AktivitasFilters = {}): Promise<number> {
    const where: any = {};
    if (filters.rkAnggotaId) where.rkAnggotaId = filters.rkAnggotaId;
    if (filters.kegiatanId) where.kegiatanId = filters.kegiatanId;
    if (filters.siklusId) where.siklusId = filters.siklusId;
    if (filters.status) where.status = filters.status;
    if (filters.approvalStatus) where.approvalStatus = filters.approvalStatus;
    if (filters.origin) where.origin = filters.origin;
    if (!filters.includeDeleted) where.deletedAt = null;
    return this.prisma.aktivitas.count({ where });
  }

  async findNonDoneInSiklus(siklusId: string): Promise<Aktivitas[]> {
    const rows = await this.prisma.aktivitas.findMany({
      where: {
        siklusId,
        deletedAt: null,
        status: { notIn: ['DONE'] },
      },
      include: aktivitasInclude,
    });
    return rows.map((r) => this.toDomain(r));
  }

  async findIncompleteBySiklus(siklusId: string): Promise<Aktivitas[]> {
    const rows = await this.prisma.aktivitas.findMany({
      where: {
        siklusId,
        deletedAt: null,
        tipePeriode: 'PERIODIK',
        status: { notIn: ['DONE'] },
      },
      include: aktivitasInclude,
    });
    return rows.map((r) => this.toDomain(r));
  }

  async carryOverToSiklus(aktivitasIds: string[], targetSiklusId: string): Promise<number> {
    const result = await this.prisma.aktivitas.updateMany({
      where: { id: { in: aktivitasIds }, deletedAt: null },
      data: { siklusId: targetSiklusId },
    });
    for (const id of aktivitasIds) {
      const current = await this.prisma.aktivitas.findUnique({
        where: { id },
        select: { carryOverCount: true, originalDueDate: true, dueDate: true },
      });
      if (!current) continue;
      await this.prisma.aktivitas.update({
        where: { id },
        data: {
          carryOverCount: (current.carryOverCount ?? 0) + 1,
          originalDueDate: current.originalDueDate ?? current.dueDate,
          status: 'TODO',
        },
      });
    }
    return result.count;
  }
}
