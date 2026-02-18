import { TaskItem } from '../../entities/TaskItem';
import { ITaskItemRepository, UpdateTaskItemDTO } from '../../repositories/ITaskItemRepository';

export interface UpdateTaskItemRequest {
  id: string;
  data: UpdateTaskItemDTO;
}

export interface UpdateTaskItemResponse {
  success: boolean;
  taskItem?: TaskItem;
  error?: string;
}

export class UpdateTaskItemUseCase {
  constructor(private taskItemRepository: ITaskItemRepository) {}

  async execute(request: UpdateTaskItemRequest): Promise<UpdateTaskItemResponse> {
    try {
      const existing = await this.taskItemRepository.findById(request.id);
      if (!existing) return { success: false, error: 'Task item not found' };
      if (existing.isDeleted) return { success: false, error: 'Cannot update deleted task item' };

      // Validate code uniqueness if code is being changed
      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.taskItemRepository.codeExists(
          existing.rkAnggotaId,
          request.data.code,
          request.id
        );

        if (codeExists) {
          return { success: false, error: 'Task item code already exists' };
        }
      }

      const taskItem = await this.taskItemRepository.update(request.id, request.data);
      return { success: true, taskItem };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update task item',
      };
    }
  }
}
