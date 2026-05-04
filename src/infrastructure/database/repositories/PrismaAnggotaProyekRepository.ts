import { PrismaClient } from "@prisma/client";
import {
  IAnggotaProyekRepository,
  CreateAnggotaProyekDTO,
  AnggotaProyekFilters,
} from "@/core/repositories/IAnggotaProyekRepository";
import { AnggotaProyek } from "@/core/entities/AnggotaProyek";

export class PrismaAnggotaProyekRepository
  implements IAnggotaProyekRepository
{
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): AnggotaProyek {
    return new AnggotaProyek({
      id: data.id,
      proyekId: data.proyekId,
      pegawaiId: data.pegawaiId,
      role: data.role,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt || undefined,
    });
  }

  async create(data: CreateAnggotaProyekDTO): Promise<AnggotaProyek> {
    const result = await this.prisma.anggotaProyek.create({
      data: {
        proyekId: data.proyekId,
        pegawaiId: data.pegawaiId,
        role: data.role ?? "MEMBER",
      },
    });
    return this.toDomain(result);
  }

  async findById(id: string): Promise<AnggotaProyek | null> {
    const result = await this.prisma.anggotaProyek.findFirst({
      where: { id, deletedAt: null },
    });
    return result ? this.toDomain(result) : null;
  }

  async findByProyekAndPegawai(
    proyekId: string,
    pegawaiId: string,
  ): Promise<AnggotaProyek | null> {
    const result = await this.prisma.anggotaProyek.findFirst({
      where: { proyekId, pegawaiId, deletedAt: null },
    });
    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: AnggotaProyekFilters): Promise<AnggotaProyek[]> {
    const where: any = {};
    if (filters.proyekId) where.proyekId = filters.proyekId;
    if (!filters.includeDeleted) where.deletedAt = null;

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.anggotaProyek.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    });
    return results.map((r) => this.toDomain(r));
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.anggotaProyek.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<AnggotaProyek> {
    const result = await this.prisma.anggotaProyek.update({
      where: { id },
      data: { deletedAt: null },
    });
    return this.toDomain(result);
  }

  async count(filters: AnggotaProyekFilters): Promise<number> {
    const where: any = {};
    if (filters.proyekId) where.proyekId = filters.proyekId;
    if (!filters.includeDeleted) where.deletedAt = null;
    return this.prisma.anggotaProyek.count({ where });
  }
}
