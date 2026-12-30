/**
 * Prisma Implementation: PegawaiRepository
 *
 * Implements the IPegawaiRepository interface using Prisma.
 * Create is transactional: creates User + Pegawai.
 */

import { PrismaClient, Prisma } from '@/infrastructure/database/prisma/generated-client';
import {
  IPegawaiRepository,
  CreatePegawaiDTO,
  UpdatePegawaiDTO,
  PegawaiFilters,
} from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";
import { ConflictError } from "@/core/errors/domain-error";
import { LOGIN_ELIGIBLE_EMPLOYEE_STATUSES } from "@/core/policies/login-eligibility";
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';
import { buildPegawaiScopeWhere } from "./pegawai-list-scope";

const passwordHasher = new BunPasswordHasher();

/** Kunci advisory untuk perubahan Super Admin (ADR 0013); jangan dipakai ulang untuk hal lain. */
const SUPER_ADMIN_LOCK_KEY = 91013;

export class PrismaPegawaiRepository implements IPegawaiRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(record: any): Pegawai {
    // Rekonstruksi dari DB dengan Pegawai.fromRecord agar record lama
    // (mis. NIP pra-migrasi) tidak melempar error validasi.
    return Pegawai.fromRecord({
      id: record.id,
      userId: record.userId,
      unitKerjaId: record.unitKerjaId,
      role: record.role,
      nip: record.nip,
      nipBps: record.nipBps,
      namaLengkap: record.namaLengkap,
      email: record.email,
      nomorHp: record.nomorHp,
      jabatan: record.jabatan,
      jenisJabatan: record.jenisJabatan,
      golongan: record.golongan,
      eselon: record.eselon,
      atasanId: record.atasanId,
      tanggalMasuk: record.tanggalMasuk,
      status: record.status,
      foto: record.foto,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      deletedAt: record.deletedAt,
      unitKerja: record.unitKerja
        ? {
            id: record.unitKerja.id,
            name: record.unitKerja.name,
            code: record.unitKerja.code,
          }
        : undefined,
      user: record.user
        ? {
            id: record.user.id,
            email: record.user.email,
            name: record.user.name,
            isActive: record.user.isActive,
          }
        : undefined,
      atasan: record.atasan
        ? {
            id: record.atasan.id,
            namaLengkap: record.atasan.namaLengkap,
            jabatan: record.atasan.jabatan,
          }
        : undefined,
    });
  }

  private buildWhere(filters?: PegawaiFilters): Prisma.PegawaiWhereInput {
    // Klausa AND: kumpulkan kondisi filter standar + scope aktor
    const clauses: Prisma.PegawaiWhereInput[] = [];

    const base: Prisma.PegawaiWhereInput = {};

    if (filters?.unitKerjaId) {
      base.unitKerjaId = filters.unitKerjaId;
    }

    if (filters?.status) {
      // PegawaiFilters.status adalah string; Prisma mengharapkan enum StatusPegawai
      base.status = filters.status as Prisma.EnumStatusPegawaiFilter | undefined;
    }

    if (filters?.jenisJabatan) {
      // PegawaiFilters.jenisJabatan adalah string; Prisma mengharapkan enum JenisJabatan
      base.jenisJabatan = filters.jenisJabatan as Prisma.EnumJenisJabatanFilter | undefined;
    }

    if (filters?.search) {
      base.OR = [
        { namaLengkap: { contains: filters.search, mode: "insensitive" } },
        { nip: { contains: filters.search, mode: "insensitive" } },
        { nipBps: { contains: filters.search, mode: "insensitive" } },
        { email: { contains: filters.search, mode: "insensitive" } },
      ];
    }

    if (!filters?.includeDeleted) {
      base.deletedAt = null;
    }

    clauses.push(base);

    // Terapkan scope aktor untuk pembatasan akses daftar
    if (filters?.scope) {
      clauses.push(buildPegawaiScopeWhere(filters.scope));
    }

    return clauses.length === 1 ? clauses[0] : { AND: clauses };
  }

  private readonly includeRelations = {
    unitKerja: { select: { id: true, name: true, code: true } },
    user: { select: { id: true, email: true, name: true, isActive: true } },
    atasan: { select: { id: true, namaLengkap: true, jabatan: true } },
  };

  async create(data: CreatePegawaiDTO): Promise<Pegawai> {
    const hashedPassword = await passwordHasher.hash(data.password);

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Create User
      const user = await tx.user.create({
        data: {
          email: data.email,
          password: hashedPassword,
          name: data.namaLengkap,
          isActive: true,
        },
      });

      // 2. Create Pegawai with role
      const pegawai = await tx.pegawai.create({
        data: {
          userId: user.id,
          unitKerjaId: data.unitKerjaId,
          role: (data.role as any) || "PEGAWAI",
          nip: data.nip,
          nipBps: data.nipBps,
          namaLengkap: data.namaLengkap,
          email: data.email,
          nomorHp: data.nomorHp,
          jabatan: data.jabatan,
          jenisJabatan: data.jenisJabatan as any,
          golongan: data.golongan,
          eselon: data.eselon,
          atasanId: data.atasanId,
          tanggalMasuk: data.tanggalMasuk,
          status: (data.status as any) || "AKTIF",
          foto: data.foto,
        },
        include: this.includeRelations,
      });

      return pegawai;
    });

    return this.toDomain(result);
  }

  /**
   * Tolak bila `id` adalah Super Admin terakhir yang bisa login (`AKTIF` atau `CUTI`). Dipanggil dalam transaksi
   * sebelum hapus/nonaktif/ganti role; advisory lock mencegah dua Super Admin
   * saling mencabut pada saat yang sama.
   */
  private async assertNotLastSuperAdmin(tx: Prisma.TransactionClient, id: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SUPER_ADMIN_LOCK_KEY})`;
    const aktif = await tx.pegawai.findMany({
      where: { role: "SUPER_ADMIN", status: { in: [...LOGIN_ELIGIBLE_EMPLOYEE_STATUSES] }, deletedAt: null, user: { isActive: true, deletedAt: null } },
      select: { id: true },
    });
    if (aktif.length === 1 && aktif[0].id === id) {
      throw new ConflictError("Super Admin aktif terakhir tidak dapat dihapus, dinonaktifkan, atau diganti role-nya");
    }
  }

  /** Soft-delete: jangan kembalikan baris yang sudah dihapus. */
  async findById(id: string): Promise<Pegawai | null> {
    const record = await this.prisma.pegawai.findFirst({
      where: { id, deletedAt: null },
      include: this.includeRelations,
    });

    return record ? this.toDomain(record) : null;
  }

  async findByNip(nip: string): Promise<Pegawai | null> {
    const record = await this.prisma.pegawai.findFirst({
      where: { nip, deletedAt: null },
      include: this.includeRelations,
    });

    return record ? this.toDomain(record) : null;
  }

  async findByNipBps(nipBps: string): Promise<Pegawai | null> {
    const record = await this.prisma.pegawai.findFirst({
      where: { nipBps, deletedAt: null },
      include: this.includeRelations,
    });

    return record ? this.toDomain(record) : null;
  }

  async findByUserId(userId: string): Promise<Pegawai | null> {
    const record = await this.prisma.pegawai.findFirst({
      where: { userId, deletedAt: null },
      include: this.includeRelations,
    });

    return record ? this.toDomain(record) : null;
  }

  async findAll(filters?: PegawaiFilters): Promise<Pegawai[]> {
    const where = this.buildWhere(filters);
    const page = filters?.page || 1;
    const limit = filters?.limit || 20;

    const records = await this.prisma.pegawai.findMany({
      where,
      include: this.includeRelations,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    });

    return records.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdatePegawaiDTO): Promise<Pegawai> {
    const result = await this.prisma.$transaction(async (tx) => {
      const updateData: any = {};

      if (data.unitKerjaId !== undefined) updateData.unitKerjaId = data.unitKerjaId;
      if (data.role !== undefined) updateData.role = data.role;
      if (data.nipBps !== undefined) updateData.nipBps = data.nipBps;
      if (data.namaLengkap !== undefined) updateData.namaLengkap = data.namaLengkap;
      if (data.email !== undefined) updateData.email = data.email;
      if (data.nomorHp !== undefined) updateData.nomorHp = data.nomorHp;
      if (data.jabatan !== undefined) updateData.jabatan = data.jabatan;
      if (data.jenisJabatan !== undefined) updateData.jenisJabatan = data.jenisJabatan;
      if (data.golongan !== undefined) updateData.golongan = data.golongan;
      if (data.eselon !== undefined) updateData.eselon = data.eselon;
      if (data.atasanId !== undefined) updateData.atasanId = data.atasanId;
      if (data.tanggalMasuk !== undefined) updateData.tanggalMasuk = data.tanggalMasuk;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.foto !== undefined) updateData.foto = data.foto;

      const pegawai = await tx.pegawai.findUnique({ where: { id } });
      if (!pegawai) throw new Error("Pegawai not found");

      if (
        (data.role !== undefined && data.role !== "SUPER_ADMIN") ||
        (data.status !== undefined && !LOGIN_ELIGIBLE_EMPLOYEE_STATUSES.some((status) => status === data.status))
      ) {
        await this.assertNotLastSuperAdmin(tx, id);
      }

      if (data.email !== undefined && pegawai.email !== data.email) {
        await tx.user.update({
          where: { id: pegawai.userId },
          data: { email: data.email },
        });
      }

      const record = await tx.pegawai.update({
        where: { id },
        data: updateData,
        include: this.includeRelations,
      });

      return record;
    });

    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    const pegawai = await this.prisma.pegawai.findUnique({ where: { id } });
    if (!pegawai) return;

    await this.prisma.$transaction(async (tx) => {
      await this.assertNotLastSuperAdmin(tx, id);
      await tx.pegawai.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      await tx.user.update({
        where: { id: pegawai.userId },
        data: { isActive: false },
      });
    });
  }

  async restore(id: string): Promise<Pegawai> {
    const pegawai = await this.prisma.pegawai.findUnique({ where: { id } });
    if (!pegawai) throw new Error("Pegawai not found");

    await this.prisma.user.update({
      where: { id: pegawai.userId },
      data: { isActive: true },
    });

    const record = await this.prisma.pegawai.update({
      where: { id },
      data: { deletedAt: null },
      include: this.includeRelations,
    });

    return this.toDomain(record);
  }

  async nipExists(nip: string, excludeId?: string): Promise<boolean> {
    const where: any = { nip, deletedAt: null };
    if (excludeId) {
      where.id = { not: excludeId };
    }
    const count = await this.prisma.pegawai.count({ where });
    return count > 0;
  }

  async nipBpsExists(nipBps: string, excludeId?: string): Promise<boolean> {
    const where: any = { nipBps, deletedAt: null };
    if (excludeId) {
      where.id = { not: excludeId };
    }
    const count = await this.prisma.pegawai.count({ where });
    return count > 0;
  }

  async emailExists(email: string, excludeId?: string): Promise<boolean> {
    const where: any = { email, deletedAt: null };
    if (excludeId) {
      const pegawai = await this.prisma.pegawai.findUnique({
        where: { id: excludeId },
        select: { email: true },
      });
      if (pegawai && pegawai.email === email) {
        return false;
      }
    }
    const count = await this.prisma.pegawai.count({ where });
    return count > 0;
  }

  async count(filters?: PegawaiFilters): Promise<number> {
    const where = this.buildWhere(filters);
    return this.prisma.pegawai.count({ where });
  }

  async toggleActive(id: string, isActive: boolean): Promise<Pegawai> {
    const pegawai = await this.prisma.pegawai.findUnique({ where: { id } });
    if (!pegawai) throw new Error("Pegawai not found");

    await this.prisma.$transaction(async (tx) => {
      if (!isActive) await this.assertNotLastSuperAdmin(tx, id);
      await tx.user.update({
        where: { id: pegawai.userId },
        data: { isActive },
      });
    });

    const record = await this.prisma.pegawai.findUnique({
      where: { id },
      include: this.includeRelations,
    });

    return this.toDomain(record);
  }

  async resetPassword(id: string, hashedPassword: string): Promise<void> {
    const pegawai = await this.prisma.pegawai.findUnique({ where: { id } });
    if (!pegawai) throw new Error("Pegawai not found");

    await this.prisma.user.update({
      where: { id: pegawai.userId },
      data: { password: hashedPassword },
    });
  }
}
