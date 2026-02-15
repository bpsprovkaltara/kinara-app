import { ITaskItemRepository } from '../../repositories/ITaskItemRepository';

export interface DeleteTaskItemRequest {
  id: string;
}

export interface DeleteTaskItemResponse {
  success: boolean;
  error?: string;
}

export class DeleteTaskItemUseCase {
  constructor(private taskItemRepository: ITaskItemRepository) {}

  async execute(request: DeleteTaskItemRequest): Promise<DeleteTaskItemResponse> {
    try {
      const taskItem = await this.taskItemRepository.findById(request.id);
      if (!taskItem) return { success: false, error: 'Task item not found' };
      if (taskItem.isDeleted) return { success: false, error: 'Task item is already deleted' };
      await this.taskItemRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete task item',
      };
    }
  }
}
