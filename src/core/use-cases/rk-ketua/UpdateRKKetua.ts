import { RKKetua } from '../../entities/RKKetua';
import { IRKKetuaRepository, UpdateRKKetuaDTO } from '../../repositories/IRKKetuaRepository';

export interface UpdateRKKetuaRequest {
  id: string;
  data: UpdateRKKetuaDTO;
}

export interface UpdateRKKetuaResponse {
  success: boolean;
  rkKetua?: RKKetua;
  error?: string;
}

export class UpdateRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  async execute(request: UpdateRKKetuaRequest): Promise<UpdateRKKetuaResponse> {
    try {
      const existing = await this.rkKetuaRepository.findById(request.id);
      if (!existing) return { success: false, error: 'RK Ketua not found' };
      if (existing.isDeleted) return { success: false, error: 'Cannot update deleted rk ketua' };
      const rkKetua = await this.rkKetuaRepository.update(request.id, request.data);
      return { success: true, rkKetua };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to update rk ketua' };
    }
  }
}
