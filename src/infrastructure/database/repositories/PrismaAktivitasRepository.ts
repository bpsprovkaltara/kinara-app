import { PrismaClient, StatusAktivitas, JenisAktivitas, SatuanTarget } from '@/infrastructure/database/prisma/generated-client';
import {
  IAktivitasRepository,
  CreateAktivitasDTO,
  UpdateAktivitasDTO,
  AktivitasFilters,
} from '@/core/repositories/IAktivitasRepository';
import { Aktivitas } from '@/core/entities/Aktivitas';

export class PrismaAktivitasRepository implements IAktivitasRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): Aktivitas {
    return new Aktivitas({
      id: data.id,
      kegiatanRKAnggotaId: data.kegiatanRKAnggotaId,
      code: data.code,
      name: data.name,
      description: data.description,
      status: data.status,
      jenisAktivitas: data.jenisAktivitas ?? undefined,
      jumlahTarget: data.jumlahTarget ? Number(data.jumlahTarget) : undefined,
      satuanTarget: data.satuanTarget ?? undefined,
      buktiUrl: data.buktiUrl ?? undefined,
      buktiFilePath: data.buktiFilePath ?? undefined,
      startDate: data.startDate ?? undefined,
      dueDate: data.dueDate ?? undefined,
      completedAt: data.completedAt ?? undefined,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
      kegiatanRKAnggota: data.kegiatanRKAnggota
        ? {
            id: data.kegiatanRKAnggota.id,
            rkAnggota: {
              id: data.kegiatanRKAnggota.rkAnggota.id,
              code: data.kegiatanRKAnggota.rkAnggota.code,
              name: data.kegiatanRKAnggota.rkAnggota.name,
              anggota: data.kegiatanRKAnggota.rkAnggota.anggota.map((a: any) => ({
                pegawai: a.pegawai,
              })),
            },
          }
        : undefined,
    });
  }

  async create(data: CreateAktivitasDTO): Promise<Aktivitas> {
    const code = data.code || (await this.generateNextCode(data.kegiatanRKAnggotaId));
    const result = await this.prisma.aktivitas.create({
      data: {
        kegiatanRKAnggotaId: data.kegiatanRKAnggotaId,
        code,
        name: data.name,
        description: data.description,
        status: (data.status || 'TODO') as StatusAktivitas,
        jenisAktivitas: data.jenisAktivitas as JenisAktivitas | undefined,
        jumlahTarget: data.jumlahTarget,
        satuanTarget: data.satuanTarget as SatuanTarget | undefined,
        buktiUrl: data.buktiUrl || null,
        buktiFilePath: data.buktiFilePath || null,
        startDate: data.startDate,
        dueDate: data.dueDate,
        sortOrder: data.sortOrder,
      },
    });
    return this.toDomain(result);
  }

  async createMany(data: CreateAktivitasDTO[]): Promise<Aktivitas[]> {
    const results = await this.prisma.$transaction(async (tx) => {
      const created: any[] = [];
      for (const item of data) {
        const code = item.code || (await this.generateNextCode(item.kegiatanRKAnggotaId));
        const r = await tx.aktivitas.create({
          data: {
            kegiatanRKAnggotaId: item.kegiatanRKAnggotaId,
            code,
            name: item.name,
            description: item.description,
            status: (item.status || 'TODO') as StatusAktivitas,
            jenisAktivitas: item.jenisAktivitas as JenisAktivitas | undefined,
            jumlahTarget: item.jumlahTarget,
            satuanTarget: item.satuanTarget as SatuanTarget | undefined,
            buktiUrl: item.buktiUrl || null,
            buktiFilePath: item.buktiFilePath || null,
            startDate: item.startDate,
            dueDate: item.dueDate,
            sortOrder: item.sortOrder,
          },
        });
        created.push(r);
      }
      return created;
    });
    return results.map((r: any) => this.toDomain(r));
  }

  async findById(id: string): Promise<Aktivitas | null> {
    const r = await this.prisma.aktivitas.findUnique({
      where: { id },
      include: {
        kegiatanRKAnggota: {
          include: {
            rkAnggota: {
              include: {
                anggota: {
                  include: {
                    pegawai: { select: { id: true, namaLengkap: true, nip: true } }
                  }
                }
              }
            }
          }
        }
      }
    });
    return r ? this.toDomain(r) : null;
  }

  async findAll(filters: AktivitasFilters = {}): Promise<Aktivitas[]> {
    const where: any = {};
    if (filters.kegiatanRKAnggotaId) where.kegiatanRKAnggotaId = filters.kegiatanRKAnggotaId;
    if (filters.rkAnggotaId) {
      where.kegiatanRKAnggota = { rkAnggotaId: filters.rkAnggotaId };
    }
    if (filters.kegiatanId) {
      where.kegiatanRKAnggota = { ...(where.kegiatanRKAnggota || {}), kegiatanId: filters.kegiatanId };
    }
    if (filters.status) where.status = filters.status;
    if (!filters.includeDeleted) where.deletedAt = null;

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.aktivitas.findMany({
      where,
      include: {
        kegiatanRKAnggota: {
          include: {
            rkAnggota: {
              include: {
                anggota: {
                  include: {
                    pegawai: { select: { id: true, namaLengkap: true, nip: true } }
                  }
                }
              }
            }
          }
        }
      },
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
    if (data.jenisAktivitas !== undefined)
      updateData.jenisAktivitas = data.jenisAktivitas as JenisAktivitas | null;
    if (data.jumlahTarget !== undefined) updateData.jumlahTarget = data.jumlahTarget;
    if (data.satuanTarget !== undefined)
      updateData.satuanTarget = data.satuanTarget as SatuanTarget | null;
    if (data.buktiUrl !== undefined) updateData.buktiUrl = data.buktiUrl || null;
    if (data.buktiFilePath !== undefined) updateData.buktiFilePath = data.buktiFilePath || null;
    if (data.startDate !== undefined) updateData.startDate = data.startDate;
    if (data.dueDate !== undefined) updateData.dueDate = data.dueDate;
    if (data.completedAt !== undefined) updateData.completedAt = data.completedAt;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

    const r = await this.prisma.aktivitas.update({
      where: { id },
      data: updateData,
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
    });
    return this.toDomain(r);
  }

  async codeExists(
    kegiatanRKAnggotaId: string,
    code: string,
    excludeId?: string,
  ): Promise<boolean> {
    const where: any = { kegiatanRKAnggotaId, code, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.aktivitas.count({ where });
    return count > 0;
  }

  async generateNextCode(kegiatanRKAnggotaId: string): Promise<string> {
    const prefix = 'AKT';
    const existing = await this.prisma.aktivitas.findMany({
      where: { kegiatanRKAnggotaId, deletedAt: null, code: { startsWith: prefix + '-' } },
      select: { code: true },
    });
    let max = 0;
    for (const r of existing) {
      const m = r.code.match(/^AKT-(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > max) max = n;
      }
    }
    return `${prefix}-${(max + 1).toString().padStart(2, '0')}`;
  }

  async count(filters: AktivitasFilters = {}): Promise<number> {
    const where: any = {};
    if (filters.kegiatanRKAnggotaId) where.kegiatanRKAnggotaId = filters.kegiatanRKAnggotaId;
    if (filters.rkAnggotaId) where.kegiatanRKAnggota = { rkAnggotaId: filters.rkAnggotaId };
    if (filters.kegiatanId) {
      where.kegiatanRKAnggota = { ...(where.kegiatanRKAnggota || {}), kegiatanId: filters.kegiatanId };
    }
    if (filters.status) where.status = filters.status;
    if (!filters.includeDeleted) where.deletedAt = null;
    return this.prisma.aktivitas.count({ where });
  }
}
