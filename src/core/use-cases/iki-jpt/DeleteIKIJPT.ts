import { IIKIJPTRepository } from '../../repositories/IIKIJPTRepository';

export interface DeleteIKIJPTRequest {
  id: string;
}

export interface DeleteIKIJPTResponse {
  success: boolean;
  error?: string;
}

export class DeleteIKIJPTUseCase {
  constructor(private ikiJptRepository: IIKIJPTRepository) {}

  async execute(request: DeleteIKIJPTRequest): Promise<DeleteIKIJPTResponse> {
    try {
      const ikiJpt = await this.ikiJptRepository.findById(request.id);
      if (!ikiJpt) return { success: false, error: 'IKI-JPT not found' };
      if (ikiJpt.isDeleted) return { success: false, error: 'IKI-JPT is already deleted' };
      await this.ikiJptRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to delete IKI-JPT' };
    }
  }
}
