/**
 * Repository Interface: TaskItem
 *
 * Defines the contract for task item data access.
 * Implementation will be in the infrastructure layer.
 */

import { TaskItem } from "../entities/TaskItem";

export interface CreateTaskItemDTO {
  rkAnggotaId: string;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  jenisTask?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date;
  dueDate?: Date;
  sortOrder?: number;
}

export interface UpdateTaskItemDTO {
  code?: string;
  name?: string;
  description?: string;
  status?: string;
  jenisTask?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date;
  dueDate?: Date;
  completedAt?: Date;
  sortOrder?: number;
}

export interface TaskItemFilters {
  rkAnggotaId?: string;
  rkAnggotaIds?: string[]; 
  timId?: string; 
  pegawaiId?: string;
  status?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface ITaskItemRepository {
  /**
   * Create a new task item
   */
  create(data: CreateTaskItemDTO): Promise<TaskItem>;

  /**
   * Find task item by ID
   */
  findById(id: string): Promise<TaskItem | null>;

  /**
   * Find all task items with optional filters
   */
  findAll(filters?: TaskItemFilters): Promise<TaskItem[]>;

  /**
   * Update task item
   */
  update(id: string, data: UpdateTaskItemDTO): Promise<TaskItem>;

  /**
   * Soft delete task item
   */
  softDelete(id: string): Promise<void>;

  /**
   * Restore soft-deleted task item
   */
  restore(id: string): Promise<TaskItem>;

  /**
   * Check if code exists
   */
  codeExists(rkAnggotaId: string, code: string, excludeId?: string): Promise<boolean>;

  /**
   * Generate next sequential code
   */
  generateNextCode(rkAnggotaId: string): Promise<string>;

  /**
   * Create multiple task items in a single transaction
   */
  createMany(data: CreateTaskItemDTO[]): Promise<TaskItem[]>;

  /**
   * Count total task items
   */
  count(filters?: TaskItemFilters): Promise<number>;
}
