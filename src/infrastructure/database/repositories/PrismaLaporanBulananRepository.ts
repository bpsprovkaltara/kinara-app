/**
 * Modul: Repository: PrismaLaporanBulananRepository
 * Tanggung jawab: Implementasi Prisma untuk Laporan Bulanan Repository;
 *   filter soft delete, mapper toDomain, upsert idempotent via findExisting.
 */

import { PrismaClient, Prisma } from '@/infrastructure/database/prisma/generated-client';
import {
  ILaporanBulananRepository,
  CreateLaporanBulananDTO,
  LaporanBulananFilters,
} from '@/core/repositories/ILaporanBulananRepository';
import { LaporanBulanan, LaporanScope } from '@/core/entities/LaporanBulanan';

export class PrismaLaporanBulananRepository implements ILaporanBulananRepository {
  constructor(private prisma: PrismaClient) {}

  /** Mapper: baris Prisma → domain entity. */
  private toDomain(data: any): LaporanBulanan {
    return new LaporanBulanan({
      id: data.id,
      periodeKinerjaId: data.periodeKinerjaId ?? null,
      siklusPenugasanId: data.siklusPenugasanId ?? null,
      scope: data.scope as LaporanScope,
      timId: data.timId ?? null,
      pegawaiId: data.pegawaiId ?? null,
      tahun: data.tahun,
      bulan: data.bulan,
      judul: data.judul,
      status: data.status,
      totalAktivitas: data.totalAktivitas,
      aktivitasSelesai: data.aktivitasSelesai,
      persenPenyelesaian: data.persenPenyelesaian,
      totalProyek: data.totalProyek,
      snapshot: (data.snapshot as Record<string, unknown>) ?? {},
      generatedById: data.generatedById ?? null,
      generatedAt: data.generatedAt,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt ?? null,
      tim: data.tim ? { id: data.tim.id, name: data.tim.name } : null,
      pegawai: data.pegawai
        ? { id: data.pegawai.id, namaLengkap: data.pegawai.namaLengkap, nip: data.pegawai.nip }
        : null,
      periode: data.periode
        ? { id: data.periode.id, name: data.periode.name, year: data.periode.year }
        : null,
    });
  }

  async create(data: CreateLaporanBulananDTO): Promise<LaporanBulanan> {
    const result = await this.prisma.laporanBulanan.create({
      data: {
        periodeKinerjaId: data.periodeKinerjaId ?? null,
        siklusPenugasanId: data.siklusPenugasanId ?? null,
        scope: data.scope,
        timId: data.timId ?? null,
        pegawaiId: data.pegawaiId ?? null,
        tahun: data.tahun,
        bulan: data.bulan,
        judul: data.judul,
        status: data.status ?? 'FINAL',
        totalAktivitas: data.totalAktivitas,
        aktivitasSelesai: data.aktivitasSelesai,
        persenPenyelesaian: data.persenPenyelesaian,
        totalProyek: data.totalProyek,
        snapshot: (data.snapshot ?? {}) as Prisma.InputJsonValue,
        generatedById: data.generatedById ?? null,
        generatedAt: new Date(),
      },
      include: {
        tim: { select: { id: true, name: true } },
        pegawai: { select: { id: true, namaLengkap: true, nip: true } },
        periode: { select: { id: true, name: true, year: true } },
      },
    });
    return this.toDomain(result);
  }

  async findById(id: string): Promise<LaporanBulanan | null> {
    const result = await this.prisma.laporanBulanan.findFirst({
      where: { id, deletedAt: null },
      include: {
        tim: { select: { id: true, name: true } },
        pegawai: { select: { id: true, namaLengkap: true, nip: true } },
        periode: { select: { id: true, name: true, year: true } },
      },
    });
    return result ? this.toDomain(result) : null;
  }

  async findExisting(
    scope: LaporanScope,
    timId: string | null,
    pegawaiId: string | null,
    tahun: number,
    bulan: number,
  ): Promise<LaporanBulanan | null> {
    const result = await this.prisma.laporanBulanan.findFirst({
      where: {
        scope,
        timId: timId ?? undefined,
        pegawaiId: pegawaiId ?? undefined,
        tahun,
        bulan,
        deletedAt: null,
      },
      include: {
        tim: { select: { id: true, name: true } },
        pegawai: { select: { id: true, namaLengkap: true, nip: true } },
        periode: { select: { id: true, name: true, year: true } },
      },
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: LaporanBulananFilters = {}): Promise<LaporanBulanan[]> {
    const where: any = {};
    if (!filters.includeDeleted) where.deletedAt = null;
    if (filters.scope) where.scope = filters.scope;
    if (filters.timId) where.timId = filters.timId;
    if (filters.pegawaiId) where.pegawaiId = filters.pegawaiId;
    if (filters.tahun) where.tahun = filters.tahun;
    if (filters.bulan) where.bulan = filters.bulan;
    if (filters.periodeKinerjaId) where.periodeKinerjaId = filters.periodeKinerjaId;
    // Clamp scope non-admin: OR viewer menggantikan filter timId/pegawaiId mentah.
    if (filters.viewerScoping) {
      delete where.timId;
      delete where.pegawaiId;
      where.OR = [
        { pegawaiId: filters.viewerScoping.pegawaiId },
        { timId: { in: filters.viewerScoping.timIds } },
      ];
    }

    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;

    const rows = await this.prisma.laporanBulanan.findMany({
      where,
      orderBy: [{ tahun: 'desc' }, { bulan: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        tim: { select: { id: true, name: true } },
        pegawai: { select: { id: true, namaLengkap: true, nip: true } },
        periode: { select: { id: true, name: true, year: true } },
      },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async save(entity: LaporanBulanan): Promise<LaporanBulanan> {
    const result = await this.prisma.laporanBulanan.update({
      where: { id: entity.id },
      data: {
        judul: entity.judul,
        status: entity.status,
        totalAktivitas: entity.totalAktivitas,
        aktivitasSelesai: entity.aktivitasSelesai,
        persenPenyelesaian: entity.persenPenyelesaian,
        totalProyek: entity.totalProyek,
        snapshot: entity.snapshot as any,
        generatedById: entity.generatedById,
        generatedAt: entity.generatedAt,
        updatedAt: new Date(),
      },
      include: {
        tim: { select: { id: true, name: true } },
        pegawai: { select: { id: true, namaLengkap: true, nip: true } },
        periode: { select: { id: true, name: true, year: true } },
      },
    });
    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.laporanBulanan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async count(filters: LaporanBulananFilters = {}): Promise<number> {
    const where: any = {};
    if (!filters.includeDeleted) where.deletedAt = null;
    if (filters.scope) where.scope = filters.scope;
    if (filters.timId) where.timId = filters.timId;
    if (filters.pegawaiId) where.pegawaiId = filters.pegawaiId;
    if (filters.tahun) where.tahun = filters.tahun;
    if (filters.bulan) where.bulan = filters.bulan;
    if (filters.periodeKinerjaId) where.periodeKinerjaId = filters.periodeKinerjaId;
    // Clamp scope non-admin: where HARUS identik dengan findAll agar total
    // pagination konsisten dengan scope viewer.
    if (filters.viewerScoping) {
      delete where.timId;
      delete where.pegawaiId;
      where.OR = [
        { pegawaiId: filters.viewerScoping.pegawaiId },
        { timId: { in: filters.viewerScoping.timIds } },
      ];
    }
    return this.prisma.laporanBulanan.count({ where });
  }
}
