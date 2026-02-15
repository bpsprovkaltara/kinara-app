import { Tim } from '../../entities/Tim';
import { ITimRepository, UpdateTimDTO } from '../../repositories/ITimRepository';

export interface UpdateTimRequest {
  id: string;
  data: UpdateTimDTO;
}

export interface UpdateTimResponse {
  success: boolean;
  tim?: Tim;
  error?: string;
}

export class UpdateTimUseCase {
  constructor(private timRepository: ITimRepository) {}

  async execute(request: UpdateTimRequest): Promise<UpdateTimResponse> {
    try {
      const existing = await this.timRepository.findById(request.id);
      if (!existing) return { success: false, error: 'Tim not found' };
      if (existing.isDeleted) return { success: false, error: 'Cannot update deleted tim' };
      const tim = await this.timRepository.update(request.id, request.data);
      return { success: true, tim };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to update tim' };
    }
  }
}
