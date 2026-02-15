import { IRKJPTRepository } from '../../repositories/IRKJPTRepository';

export interface DeleteRKJPTRequest {
  id: string;
}

export interface DeleteRKJPTResponse {
  success: boolean;
  error?: string;
}

export class DeleteRKJPTUseCase {
  constructor(private rkjptRepository: IRKJPTRepository) {}

  async execute(request: DeleteRKJPTRequest): Promise<DeleteRKJPTResponse> {
    try {
      const rkjpt = await this.rkjptRepository.findById(request.id);
      if (!rkjpt) return { success: false, error: 'RKJPT not found' };
      if (rkjpt.isDeleted) return { success: false, error: 'RKJPT is already deleted' };
      await this.rkjptRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to delete RKJPT' };
    }
  }
}
