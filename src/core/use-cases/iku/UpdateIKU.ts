import { IKU } from '../../entities/IKU';
import { IIKURepository, UpdateIKUDTO } from '../../repositories/IIKURepository';

export interface UpdateIKURequest {
  id: string;
  data: UpdateIKUDTO;
}

export interface UpdateIKUResponse {
  success: boolean;
  iku?: IKU;
  error?: string;
}

export class UpdateIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  async execute(request: UpdateIKURequest): Promise<UpdateIKUResponse> {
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
          error: 'Cannot update deleted IKU',
        };
      }

      // Check code uniqueness if code is being changed
      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.ikuRepository.codeExists(
          existing.organizationId,
          existing.periodeId,
          request.data.code,
          request.id
        );

        if (codeExists) {
          return {
            success: false,
            error: 'IKU code already exists',
          };
        }
      }

      const iku = await this.ikuRepository.update(request.id, request.data);
      return { success: true, iku };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update IKU',
      };
    }
  }
}
