import { RKAnggota } from '../../entities/RKAnggota';
import { IRKAnggotaRepository, UpdateRKAnggotaDTO } from '../../repositories/IRKAnggotaRepository';

export interface UpdateRKAnggotaRequest {
  id: string;
  data: UpdateRKAnggotaDTO;
}

export interface UpdateRKAnggotaResponse {
  success: boolean;
  rkAnggota?: RKAnggota;
  error?: string;
}

export class UpdateRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  async execute(request: UpdateRKAnggotaRequest): Promise<UpdateRKAnggotaResponse> {
    try {
      const existing = await this.rkAnggotaRepository.findById(request.id);
      if (!existing) return { success: false, error: 'RK Anggota not found' };
      if (existing.isDeleted) return { success: false, error: 'Cannot update deleted rk anggota' };
      const rkAnggota = await this.rkAnggotaRepository.update(request.id, request.data);
      return { success: true, rkAnggota };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update rk anggota',
      };
    }
  }
}
