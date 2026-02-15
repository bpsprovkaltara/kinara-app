import { IKIJPT } from '../../entities/IKIJPT';
import { IIKIJPTRepository, UpdateIKIJPTDTO } from '../../repositories/IIKIJPTRepository';

export interface UpdateIKIJPTRequest {
  id: string;
  data: UpdateIKIJPTDTO;
}

export interface UpdateIKIJPTResponse {
  success: boolean;
  ikiJpt?: IKIJPT;
  error?: string;
}

export class UpdateIKIJPTUseCase {
  constructor(private ikiJptRepository: IIKIJPTRepository) {}

  async execute(request: UpdateIKIJPTRequest): Promise<UpdateIKIJPTResponse> {
    try {
      const existing = await this.ikiJptRepository.findById(request.id);
      if (!existing) return { success: false, error: 'IKI-JPT not found' };
      if (existing.isDeleted) return { success: false, error: 'Cannot update deleted IKI-JPT' };
      const ikiJpt = await this.ikiJptRepository.update(request.id, request.data);
      return { success: true, ikiJpt };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to update IKI-JPT' };
    }
  }
}
