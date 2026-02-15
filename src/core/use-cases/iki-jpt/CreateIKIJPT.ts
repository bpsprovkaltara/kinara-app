import { IKIJPT } from '../../entities/IKIJPT';
import { IIKIJPTRepository, CreateIKIJPTDTO } from '../../repositories/IIKIJPTRepository';

export interface CreateIKIJPTRequest {
  rkJptId: string;
  timId?: string;
  organizationId: string;
  periodeId: string;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder?: number;
}

export interface CreateIKIJPTResponse {
  success: boolean;
  ikiJpt?: IKIJPT;
  error?: string;
}

export class CreateIKIJPTUseCase {
  constructor(private ikiJptRepository: IIKIJPTRepository) {}

  async execute(request: CreateIKIJPTRequest): Promise<CreateIKIJPTResponse> {
    try {
      const codeExists = await this.ikiJptRepository.codeExists(
        request.rkJptId,
        request.code
      );

      if (codeExists) {
        return {
          success: false,
          error: 'IKI-JPT code already exists in this RK JPT',
        };
      }

      const ikiJpt = await this.ikiJptRepository.create(request);
      return { success: true, ikiJpt };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create IKI-JPT',
      };
    }
  }
}
