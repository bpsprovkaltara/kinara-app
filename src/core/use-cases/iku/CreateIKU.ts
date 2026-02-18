import { IKU } from '../../entities/IKU';
import { IIKURepository, CreateIKUDTO } from '../../repositories/IIKURepository';

export interface CreateIKURequest extends CreateIKUDTO {}

export interface CreateIKUResponse {
  success: boolean;
  iku?: IKU;
  error?: string;
}

export class CreateIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  async execute(request: CreateIKURequest): Promise<CreateIKUResponse> {
    try {
      // Only validate if code is provided (otherwise auto-generated in repo)
      if (request.code) {
        const codeExists = await this.ikuRepository.codeExists(
          request.periodeId,
          request.code
        );

        if (codeExists) {
          return {
            success: false,
            error: 'IKU code already exists in this period',
          };
        }
      }

      const iku = await this.ikuRepository.create(request);
      return { success: true, iku };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create IKU',
      };
    }
  }
}
