import { TaskItem } from "../../entities/TaskItem";
import {
  ITaskItemRepository,
  CreateTaskItemDTO,
} from "../../repositories/ITaskItemRepository";

export interface CreateTaskItemRequest {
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

export interface CreateTaskItemResponse {
  success: boolean;
  taskItem?: TaskItem;
  error?: string;
}

export class CreateTaskItemUseCase {
  constructor(private taskItemRepository: ITaskItemRepository) {}

  async execute(
    request: CreateTaskItemRequest,
  ): Promise<CreateTaskItemResponse> {
    try {
      // Only validate if code is provided (otherwise auto-generated in repo)
      if (request.code) {
        const codeExists = await this.taskItemRepository.codeExists(
          request.rkAnggotaId,
          request.code
        );
        if (codeExists) {
          return {
            success: false,
            error: 'Task item code already exists in this RK Anggota',
          };
        }
      }
      const taskItem = await this.taskItemRepository.create(request);
      return { success: true, taskItem };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to create task item",
      };
    }
  }
}
