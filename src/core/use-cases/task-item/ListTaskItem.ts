import { TaskItem } from '../../entities/TaskItem';
import { ITaskItemRepository, TaskItemFilters } from '../../repositories/ITaskItemRepository';

export interface ListTaskItemRequest {
  filters?: TaskItemFilters;
}

export interface ListTaskItemResponse {
  success: boolean;
  data: TaskItem[];
  total: number;
  error?: string;
}

export class ListTaskItemUseCase {
  constructor(private taskItemRepository: ITaskItemRepository) {}

  async execute(request: ListTaskItemRequest = {}): Promise<ListTaskItemResponse> {
    try {
      const filters = {
        ...request.filters,
        includeDeleted: request.filters?.includeDeleted || false,
      };
      const data = await this.taskItemRepository.findAll(filters);
      const total = await this.taskItemRepository.count(filters);
      return { success: true, data, total };
    } catch (error) {
      return {
        success: false,
        data: [],
        total: 0,
        error: error instanceof Error ? error.message : 'Failed to list task items',
      };
    }
  }
}
