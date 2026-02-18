import { TaskItem } from "../../entities/TaskItem";
import {
  ITaskItemRepository,
  CreateTaskItemDTO,
} from "../../repositories/ITaskItemRepository";

export interface BulkCreateTaskItemRequest {
  tasks: Array<{
    rkAnggotaId: string;
    code?: string;
    name: string;
    description?: string;
    status?: string;
    bobot?: number;
    startDate?: Date;
    dueDate?: Date;
    sortOrder?: number;
  }>;
}

export interface BulkCreateTaskItemResponse {
  success: boolean;
  taskItems?: TaskItem[];
  error?: string;
}

export class BulkCreateTaskItemUseCase {
  constructor(private taskItemRepository: ITaskItemRepository) {}

  async execute(
    request: BulkCreateTaskItemRequest,
  ): Promise<BulkCreateTaskItemResponse> {
    try {
      if (!request.tasks || request.tasks.length === 0) {
        return { success: false, error: "No tasks provided" };
      }

      if (request.tasks.length > 50) {
        return { success: false, error: "Maximum 50 tasks per bulk operation" };
      }

      // Validate codes are unique within the same rkAnggotaId if provided
      const codesByRK = new Map<string, string[]>();
      for (const task of request.tasks) {
        if (task.code) {
          const codes = codesByRK.get(task.rkAnggotaId) || [];
          if (codes.includes(task.code)) {
            return {
              success: false,
              error: `Duplicate code "${task.code}" for the same RK Anggota`,
            };
          }
          codes.push(task.code);
          codesByRK.set(task.rkAnggotaId, codes);

          const exists = await this.taskItemRepository.codeExists(
            task.rkAnggotaId,
            task.code,
          );
          if (exists) {
            return {
              success: false,
              error: `Code "${task.code}" already exists in RK Anggota`,
            };
          }
        }
      }

      const dtos: CreateTaskItemDTO[] = request.tasks.map((task) => ({
        rkAnggotaId: task.rkAnggotaId,
        code: task.code,
        name: task.name,
        description: task.description,
        status: task.status,
        bobot: task.bobot,
        startDate: task.startDate,
        dueDate: task.dueDate,
        sortOrder: task.sortOrder,
      }));

      const taskItems = await this.taskItemRepository.createMany(dtos);
      return { success: true, taskItems };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to bulk create task items",
      };
    }
  }
}
