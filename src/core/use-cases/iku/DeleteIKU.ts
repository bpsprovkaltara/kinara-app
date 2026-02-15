import { IIKURepository } from '../../repositories/IIKURepository';

export interface DeleteIKURequest {
  id: string;
}

export interface DeleteIKUResponse {
  success: boolean;
  error?: string;
}

export class DeleteIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  async execute(request: DeleteIKURequest): Promise<DeleteIKUResponse> {
    try {
      const existing = await this.ikuRepository.findById(request.id);

      if (!existing) {
        return {
          success: false,
          error: 'IKU not found',
        };
      }

      if (existing.isDeleted) {
        return {
          success: false,
          error: 'IKU is already deleted',
        };
      }

      await this.ikuRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete IKU',
      };
    }
  }
}
