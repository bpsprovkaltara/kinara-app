import { IIKIAnggotaRepository } from '../../repositories/IIKIAnggotaRepository';

export interface DeleteIKIAnggotaRequest {
  id: string;
}

export interface DeleteIKIAnggotaResponse {
  success: boolean;
  error?: string;
}

export class DeleteIKIAnggotaUseCase {
  constructor(private ikiAnggotaRepository: IIKIAnggotaRepository) {}

  async execute(request: DeleteIKIAnggotaRequest): Promise<DeleteIKIAnggotaResponse> {
    try {
      const ikiAnggota = await this.ikiAnggotaRepository.findById(request.id);
      if (!ikiAnggota) return { success: false, error: 'IKI Anggota not found' };
      if (ikiAnggota.isDeleted) return { success: false, error: 'IKI Anggota is already deleted' };
      await this.ikiAnggotaRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete iki anggota',
      };
    }
  }
}
