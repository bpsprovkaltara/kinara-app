import { IKU } from '../../entities/IKU';
import { IIKURepository } from '../../repositories/IIKURepository';

export interface GetIKURequest {
  id: string;
}

export interface GetIKUResponse {
  success: boolean;
  iku?: IKU;
  error?: string;
}

export class GetIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  async execute(request: GetIKURequest): Promise<GetIKUResponse> {
    try {
      const iku = await this.ikuRepository.findById(request.id);

      if (!iku) {
        return {
          success: false,
          error: 'IKU not found',
        };
      }

      return { success: true, iku };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch IKU',
      };
    }
  }
}
