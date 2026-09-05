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
  AktivitasListScope,
} from '@/core/repositories/IAktivitasRepository';
import { buildAktivitasScopeWhere } from './aktivitas-list-scope';
import { isUniqueCodeViolation } from './prisma-unique-violation';
import { Aktivitas } from '@/core/entities/Aktivitas';

/**
 * Shape include standar untuk kueri Aktivitas.
 * Mencakup rkAnggota.anggota.pegawaiId + rkAnggota.proyek untuk kebutuhan
 * DTO list (tim, assigned pegawai) tanpa mengubah bentuk JSON response.
 */
const aktivitasInclude = {
  rkAnggota: {
    select: {
      id: true,
      code: true,
      name: true,
      proyekId: true,
      anggota: {
        where: { deletedAt: null },
        select: {
          pegawaiId: true,
          pegawai: { select: { id: true, namaLengkap: true, nip: true } },
        },
      },
      // Relasi ke tim: RKAnggota → Proyek → RKKetua → Tim (dibutuhkan toAktivitasListItemDto)
      proyek: {
        select: {
          id: true,
          rkKetua: { select: { timId: true, tim: { select: { id: true, name: true } } } },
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
              // pegawaiId diteruskan agar DTO list dapat memetakan anggota + filter scope.
              pegawaiId: a.pegawaiId,
              pegawai: a.pegawai,
            })),
            // Propagasi relasi proyek → tim agar toAktivitasListItemDto dapat mengekstrak tim.
            proyek: data.rkAnggota.proyek ?? undefined,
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
    // Bila code sudah disediakan pemanggil, insert langsung tanpa retry
    // (retry dengan code yang sama tidak akan pernah konvergen).
    if (data.code) {
      const result = await this.prisma.aktivitas.create({
        data: {
          rkAnggotaId: data.rkAnggotaId,
          kegiatanId: data.kegiatanId ?? null,
          siklusId: data.siklusId ?? null,
          kategoriPekerjaanId: data.kategoriPekerjaanId ?? null,
          code: data.code,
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

    // code-gen + insert atomik dalam transaksi; retry P2002 pada index kode
    // aktif bila dua create bersamaan menghasilkan kode sama.
    const MAX_ATTEMPTS = 3;
    for (let attempt = 1; ; attempt++) {
      try {
        const result = await this.prisma.$transaction(async (tx) => {
          // Serialisasi codegen per RK anggota: adapter pg menjalankan tx paralel
          // di koneksi terpisah, jadi budget retry P2002 saja bisa habis di race
          // N-arah. Advisory lock transaksional rilis otomatis saat commit/rollback.
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${data.rkAnggotaId}))`;
          const code = await this.generateNextCodeForTx(
            tx,
            data.rkAnggotaId,
            data.kegiatanId ?? null,
          );
          const created = await tx.aktivitas.create({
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
          return created;
        });
        return this.toDomain(result);
      } catch (e) {
        if (attempt < MAX_ATTEMPTS && isUniqueCodeViolation(e)) continue;
        throw e;
      }
    }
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

  /** Soft-delete: jangan kembalikan baris yang sudah dihapus. */
  async findById(id: string): Promise<Aktivitas | null> {
    const r = await this.prisma.aktivitas.findFirst({
      where: { id, deletedAt: null },
      include: aktivitasInclude,
    });
    return r ? this.toDomain(r) : null;
  }

  async findByIdInScope(
    id: string,
    scope: AktivitasListScope,
  ): Promise<Aktivitas | null> {
    // Konversi scope domain ke klausa WHERE Prisma di lapisan infra.
    const scopeWhere = buildAktivitasScopeWhere(scope);
    const r = await this.prisma.aktivitas.findFirst({
      where: {
        AND: [{ id, deletedAt: null }, scopeWhere],
      },
      include: aktivitasInclude,
    });
    return r ? this.toDomain(r) : null;
  }

  async findAll(filters: AktivitasFilters = {}): Promise<Aktivitas[]> {
    const where = this.buildWhere(filters);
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

  /**
   * Membangun klausa WHERE dari AktivitasFilters.
   * Digunakan bersama oleh findAll dan count agar konsisten.
   */
  private buildWhere(filters: AktivitasFilters): Prisma.AktivitasWhereInput {
    const parts: Prisma.AktivitasWhereInput[] = [];

    if (!filters.includeDeleted) parts.push({ deletedAt: null });
    if (filters.rkAnggotaId) parts.push({ rkAnggotaId: filters.rkAnggotaId });
    if (filters.kegiatanId) parts.push({ kegiatanId: filters.kegiatanId });
    if (filters.siklusId) parts.push({ siklusId: filters.siklusId });
    if (filters.status) parts.push({ status: filters.status as Prisma.EnumStatusAktivitasFilter });
    if (filters.approvalStatus) parts.push({ approvalStatus: filters.approvalStatus as Prisma.EnumApprovalStatusNullableFilter });
    if (filters.origin) parts.push({ origin: filters.origin as Prisma.EnumOriginAktivitasFilter });

    // Filter pegawai yang terhubung sebagai anggota RK Anggota
    if (filters.pegawaiId) {
      parts.push({
        rkAnggota: { anggota: { some: { pegawaiId: filters.pegawaiId, deletedAt: null } } },
      });
    }

    // Filter tim melalui hierarki: Aktivitas → RKAnggota → Proyek → RKKetua
    if (filters.timId) {
      parts.push({ rkAnggota: { proyek: { rkKetua: { timId: filters.timId } } } });
    }

    // Pencarian teks: code, name, description + relasi kegiatan + rk-anggota
    if (filters.search) {
      const search = filters.search;
      parts.push({
        OR: [
          { code: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { kegiatan: { code: { contains: search, mode: 'insensitive' } } },
          { kegiatan: { name: { contains: search, mode: 'insensitive' } } },
          { rkAnggota: { code: { contains: search, mode: 'insensitive' } } },
          { rkAnggota: { name: { contains: search, mode: 'insensitive' } } },
        ],
      });
    }

    // Scope pembatasan akses (admin → {}, selain admin → filter rkAnggota)
    if (filters.scope) {
      const scopeWhere = buildAktivitasScopeWhere(filters.scope);
      if (Object.keys(scopeWhere).length > 0) {
        parts.push(scopeWhere);
      }
    }

    return parts.length > 0 ? { AND: parts } : {};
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
    const where = this.buildWhere(filters);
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
