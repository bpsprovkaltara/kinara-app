import { RKJPT } from '../../entities/RKJPT';
import { IRKJPTRepository } from '../../repositories/IRKJPTRepository';

export interface GetRKJPTRequest {
  id: string;
}

export interface GetRKJPTResponse {
  success: boolean;
  rkjpt?: RKJPT;
  error?: string;
}

export class GetRKJPTUseCase {
  constructor(private rkjptRepository: IRKJPTRepository) {}

  async execute(request: GetRKJPTRequest): Promise<GetRKJPTResponse> {
    try {
      const rkjpt = await this.rkjptRepository.findById(request.id);
      if (!rkjpt) return { success: false, error: 'RKJPT not found' };
      if (rkjpt.isDeleted) return { success: false, error: 'RKJPT not found' };
      return { success: true, rkjpt };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to get RKJPT' };
    }
  }
}
