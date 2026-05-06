/**
 * Prisma Implementation: TaskItemRepository
 *
 * Implements the ITaskItemRepository interface using Prisma.
 */

import { PrismaClient, StatusTaskItem, JenisTaskItem, SatuanTarget } from "@prisma/client";
import {
  ITaskItemRepository,
  CreateTaskItemDTO,
  UpdateTaskItemDTO,
  TaskItemFilters,
} from "@/core/repositories/ITaskItemRepository";
import { TaskItem } from "@/core/entities/TaskItem";

export class PrismaTaskItemRepository implements ITaskItemRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Convert Prisma model to Domain Entity
   */
  private toDomain(data: any): TaskItem {
    return new TaskItem({
      id: data.id,
      rkAnggotaId: data.rkAnggotaId,
      code: data.code,
      name: data.name,
      description: data.description,
      status: data.status,
      jenisTask: data.jenisTask ?? undefined,
      jumlahTarget: data.jumlahTarget ? Number(data.jumlahTarget) : undefined,
      satuanTarget: data.satuanTarget ?? undefined,
      buktiUrl: data.buktiUrl ?? undefined,
      buktiFilePath: data.buktiFilePath ?? undefined,
      startDate: data.startDate,
      dueDate: data.dueDate,
      completedAt: data.completedAt,
      sortOrder: data.sortOrder,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt,
    });
  }

  async create(data: CreateTaskItemDTO): Promise<TaskItem> {
    const code = data.code || (await this.generateNextCode(data.rkAnggotaId));

    const result = await this.prisma.taskItem.create({
      data: {
        rkAnggotaId: data.rkAnggotaId,
        code,
        name: data.name,
        description: data.description,
        status: (data.status || "TODO") as StatusTaskItem,
        jenisTask: data.jenisTask as JenisTaskItem | undefined,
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

  async createMany(data: CreateTaskItemDTO[]): Promise<TaskItem[]> {
    const results = await this.prisma.$transaction(async (tx) => {
      const created: any[] = [];
      for (const item of data) {
        const code = item.code || (await this.generateNextCode(item.rkAnggotaId));
        const result = await tx.taskItem.create({
          data: {
            rkAnggotaId: item.rkAnggotaId,
            code,
            name: item.name,
            description: item.description,
            status: (item.status || "TODO") as StatusTaskItem,
            jenisTask: item.jenisTask as JenisTaskItem | undefined,
            jumlahTarget: item.jumlahTarget,
            satuanTarget: item.satuanTarget as SatuanTarget | undefined,
            buktiUrl: item.buktiUrl || null,
            buktiFilePath: item.buktiFilePath || null,
            startDate: item.startDate,
            dueDate: item.dueDate,
            sortOrder: item.sortOrder,
          },
        });
        created.push(result);
      }
      return created;
    });

    return results.map((r) => this.toDomain(r));
  }

  async findById(id: string): Promise<TaskItem | null> {
    const result = await this.prisma.taskItem.findUnique({
      where: { id },
    });

    return result ? this.toDomain(result) : null;
  }

  async findAll(filters: TaskItemFilters): Promise<TaskItem[]> {
    const where: any = {};

    if (filters.rkAnggotaId) {
      where.rkAnggotaId = filters.rkAnggotaId;
    } else if (filters.rkAnggotaIds && filters.rkAnggotaIds.length > 0) {
      where.rkAnggotaId = { in: filters.rkAnggotaIds };
    }

    if (filters.pegawaiId || filters.timId) {
      where.rkAnggota = {};
      if (filters.pegawaiId) {
        where.rkAnggota.pegawaiId = filters.pegawaiId;
      }
      if (filters.timId) {
        where.rkAnggota.proyek = {
          rkKetua: {
            timId: filters.timId
          }
        };
      }
    }

    if (filters.status) {
      where.status = filters.status;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const results = await this.prisma.taskItem.findMany({
      where,
      include: {
        rkAnggota: {
          include: {
            pegawai: {
              select: { id: true, namaLengkap: true, nip: true }
            }
          }
        }
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateTaskItemDTO): Promise<TaskItem> {
    const updateData: any = {};

    if (data.code !== undefined) updateData.code = data.code;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.status !== undefined) updateData.status = data.status as StatusTaskItem;
    if (data.jenisTask !== undefined) updateData.jenisTask = data.jenisTask as JenisTaskItem;
    if (data.jumlahTarget !== undefined) updateData.jumlahTarget = data.jumlahTarget;
    if (data.satuanTarget !== undefined) updateData.satuanTarget = data.satuanTarget as SatuanTarget;
    if (data.buktiUrl !== undefined) updateData.buktiUrl = data.buktiUrl || null;
    if (data.buktiFilePath !== undefined) updateData.buktiFilePath = data.buktiFilePath || null;
    if (data.startDate !== undefined) updateData.startDate = data.startDate;
    if (data.dueDate !== undefined) updateData.dueDate = data.dueDate;
    if (data.completedAt !== undefined) updateData.completedAt = data.completedAt;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

    const result = await this.prisma.taskItem.update({
      where: { id },
      data: updateData,
    });

    return this.toDomain(result);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.taskItem.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  async restore(id: string): Promise<TaskItem> {
    const result = await this.prisma.taskItem.update({
      where: { id },
      data: {
        deletedAt: null,
      },
    });

    return this.toDomain(result);
  }

  async codeExists(rkAnggotaId: string, code: string, excludeId?: string): Promise<boolean> {
    const where: any = { rkAnggotaId, code, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.taskItem.count({ where });
    return count > 0;
  }

  async generateNextCode(rkAnggotaId: string): Promise<string> {
    const prefix = 'TSK';

    const existing = await this.prisma.taskItem.findMany({
      where: {
        rkAnggotaId,
        deletedAt: null,
        code: { startsWith: prefix + '-' },
      },
      select: { code: true },
      orderBy: { code: 'desc' },
    });

    let maxNumber = 0;
    for (const record of existing) {
      const match = record.code.match(/^TSK-(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNumber) maxNumber = num;
      }
    }

    const nextNumber = maxNumber + 1;
    return `${prefix}-${nextNumber.toString().padStart(2, '0')}`;
  }

  async count(filters: TaskItemFilters): Promise<number> {
    const where: any = {};

    if (filters.rkAnggotaId) {
      where.rkAnggotaId = filters.rkAnggotaId;
    } else if (filters.rkAnggotaIds && filters.rkAnggotaIds.length > 0) {
      where.rkAnggotaId = { in: filters.rkAnggotaIds };
    }

    if (filters.pegawaiId || filters.timId) {
      where.rkAnggota = {};
      if (filters.pegawaiId) {
        where.rkAnggota.pegawaiId = filters.pegawaiId;
      }
      if (filters.timId) {
        where.rkAnggota.proyek = {
          rkKetua: {
            timId: filters.timId
          }
        };
      }
    }

    if (filters.status) {
      where.status = filters.status;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    return this.prisma.taskItem.count({
      where,
    });
  }
}
