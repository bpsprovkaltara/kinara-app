import { IAnggotaTimRepository } from '../../repositories/IAnggotaTimRepository';

export interface RemoveAnggotaTimRequest {
  id: string;
}

export interface RemoveAnggotaTimResponse {
  success: boolean;
  error?: string;
}

export class RemoveAnggotaTimUseCase {
  constructor(private anggotaTimRepository: IAnggotaTimRepository) {}

  async execute(request: RemoveAnggotaTimRequest): Promise<RemoveAnggotaTimResponse> {
    try {
      const anggotaTim = await this.anggotaTimRepository.findById(request.id);
      if (!anggotaTim) return { success: false, error: 'Anggota tim not found' };
      if (anggotaTim.isDeleted) return { success: false, error: 'Anggota tim is already deleted' };
      await this.anggotaTimRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to remove anggota tim' };
    }
  }
}
