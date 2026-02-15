import { IKIAnggota } from '../../entities/IKIAnggota';
import { IIKIAnggotaRepository } from '../../repositories/IIKIAnggotaRepository';

export interface GetIKIAnggotaRequest {
  id: string;
}

export interface GetIKIAnggotaResponse {
  success: boolean;
  ikiAnggota?: IKIAnggota;
  error?: string;
}

export class GetIKIAnggotaUseCase {
  constructor(private ikiAnggotaRepository: IIKIAnggotaRepository) {}

  async execute(request: GetIKIAnggotaRequest): Promise<GetIKIAnggotaResponse> {
    try {
      const ikiAnggota = await this.ikiAnggotaRepository.findById(request.id);
      if (!ikiAnggota) return { success: false, error: 'IKI Anggota not found' };
      if (ikiAnggota.isDeleted) return { success: false, error: 'IKI Anggota not found' };
      return { success: true, ikiAnggota };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get iki anggota',
      };
    }
  }
}
