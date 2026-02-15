import { TaskItem } from '../../entities/TaskItem';
import { ITaskItemRepository } from '../../repositories/ITaskItemRepository';

export interface GetTaskItemRequest {
  id: string;
}

export interface GetTaskItemResponse {
  success: boolean;
  taskItem?: TaskItem;
  error?: string;
}

export class GetTaskItemUseCase {
  constructor(private taskItemRepository: ITaskItemRepository) {}

  async execute(request: GetTaskItemRequest): Promise<GetTaskItemResponse> {
    try {
      const taskItem = await this.taskItemRepository.findById(request.id);
      if (!taskItem) return { success: false, error: 'Task item not found' };
      if (taskItem.isDeleted) return { success: false, error: 'Task item not found' };
      return { success: true, taskItem };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get task item',
      };
    }
  }
}
