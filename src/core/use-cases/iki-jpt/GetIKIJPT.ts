import { IKIJPT } from '../../entities/IKIJPT';
import { IIKIJPTRepository } from '../../repositories/IIKIJPTRepository';

export interface GetIKIJPTRequest {
  id: string;
}

export interface GetIKIJPTResponse {
  success: boolean;
  ikiJpt?: IKIJPT;
  error?: string;
}

export class GetIKIJPTUseCase {
  constructor(private ikiJptRepository: IIKIJPTRepository) {}

  async execute(request: GetIKIJPTRequest): Promise<GetIKIJPTResponse> {
    try {
      const ikiJpt = await this.ikiJptRepository.findById(request.id);
      if (!ikiJpt) return { success: false, error: 'IKI-JPT not found' };
      if (ikiJpt.isDeleted) return { success: false, error: 'IKI-JPT not found' };
      return { success: true, ikiJpt };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to get IKI-JPT' };
    }
  }
}
