/**
 * Prisma Implementation: TaskItemRepository
 *
 * Implements the ITaskItemRepository interface using Prisma.
 */

import { PrismaClient, StatusTaskItem } from "@prisma/client";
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
      bobot: data.bobot ? Number(data.bobot) : undefined,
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
    const result = await this.prisma.taskItem.create({
      data: {
        rkAnggotaId: data.rkAnggotaId,
        code: data.code,
        name: data.name,
        description: data.description,
        status: (data.status || "NOT_STARTED") as StatusTaskItem,
        bobot: data.bobot,
        startDate: data.startDate,
        dueDate: data.dueDate,
        sortOrder: data.sortOrder,
      },
    });

    return this.toDomain(result);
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
    }

    if (filters.status) {
      where.status = filters.status;
    }

    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const results = await this.prisma.taskItem.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
    });

    return results.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateTaskItemDTO): Promise<TaskItem> {
    const result = await this.prisma.taskItem.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        status: data.status as StatusTaskItem | undefined,
        bobot: data.bobot,
        startDate: data.startDate,
        dueDate: data.dueDate,
        completedAt: data.completedAt,
        sortOrder: data.sortOrder,
      },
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

  async count(filters: TaskItemFilters): Promise<number> {
    const where: any = {};

    if (filters.rkAnggotaId) {
      where.rkAnggotaId = filters.rkAnggotaId;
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
