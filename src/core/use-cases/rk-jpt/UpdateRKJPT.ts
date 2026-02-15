import { RKJPT } from '../../entities/RKJPT';
import { IRKJPTRepository, UpdateRKJPTDTO } from '../../repositories/IRKJPTRepository';

export interface UpdateRKJPTRequest {
  id: string;
  data: UpdateRKJPTDTO;
}

export interface UpdateRKJPTResponse {
  success: boolean;
  rkjpt?: RKJPT;
  error?: string;
}

export class UpdateRKJPTUseCase {
  constructor(private rkjptRepository: IRKJPTRepository) {}

  async execute(request: UpdateRKJPTRequest): Promise<UpdateRKJPTResponse> {
    try {
      const existing = await this.rkjptRepository.findById(request.id);
      if (!existing) return { success: false, error: 'RKJPT not found' };
      if (existing.isDeleted) return { success: false, error: 'Cannot update deleted RKJPT' };
      const rkjpt = await this.rkjptRepository.update(request.id, request.data);
      return { success: true, rkjpt };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to update RKJPT' };
    }
  }
}
