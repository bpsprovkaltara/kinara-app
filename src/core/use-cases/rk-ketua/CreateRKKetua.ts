import { RKKetua } from '../../entities/RKKetua';
import { IRKKetuaRepository, CreateRKKetuaDTO } from '../../repositories/IRKKetuaRepository';

export interface CreateRKKetuaRequest {
  ikiJptId: string;
  timId: string;
  code: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface CreateRKKetuaResponse {
  success: boolean;
  rkKetua?: RKKetua;
  error?: string;
}

export class CreateRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  async execute(request: CreateRKKetuaRequest): Promise<CreateRKKetuaResponse> {
    try {
      const codeExists = await this.rkKetuaRepository.codeExists(request.ikiJptId, request.code);
      if (codeExists) {
        return { success: false, error: 'RK Ketua code already exists in this IKI JPT' };
      }
      const rkKetua = await this.rkKetuaRepository.create(request);
      return { success: true, rkKetua };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to create rk ketua' };
    }
  }
}
