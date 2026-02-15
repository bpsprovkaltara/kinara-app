import { IKIAnggota } from '../../entities/IKIAnggota';
import { IIKIAnggotaRepository, UpdateIKIAnggotaDTO } from '../../repositories/IIKIAnggotaRepository';

export interface UpdateIKIAnggotaRequest {
  id: string;
  data: UpdateIKIAnggotaDTO;
}

export interface UpdateIKIAnggotaResponse {
  success: boolean;
  ikiAnggota?: IKIAnggota;
  error?: string;
}

export class UpdateIKIAnggotaUseCase {
  constructor(private ikiAnggotaRepository: IIKIAnggotaRepository) {}

  async execute(request: UpdateIKIAnggotaRequest): Promise<UpdateIKIAnggotaResponse> {
    try {
      const existing = await this.ikiAnggotaRepository.findById(request.id);
      if (!existing) return { success: false, error: 'IKI Anggota not found' };
      if (existing.isDeleted) return { success: false, error: 'Cannot update deleted iki anggota' };
      const ikiAnggota = await this.ikiAnggotaRepository.update(request.id, request.data);
      return { success: true, ikiAnggota };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update iki anggota',
      };
    }
  }
}
