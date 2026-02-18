import { IAnggotaProyekRepository } from '../../repositories/IAnggotaProyekRepository';

export interface RemoveAnggotaProyekRequest {
  id: string;
}

export interface RemoveAnggotaProyekResponse {
  success: boolean;
  error?: string;
}

export class RemoveAnggotaProyekUseCase {
  constructor(private anggotaProyekRepository: IAnggotaProyekRepository) {}

  async execute(request: RemoveAnggotaProyekRequest): Promise<RemoveAnggotaProyekResponse> {
    try {
      const anggota = await this.anggotaProyekRepository.findById(request.id);
      if (!anggota) {
        return { success: false, error: 'Anggota proyek not found' };
      }

      await this.anggotaProyekRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to remove anggota proyek',
      };
    }
  }
}
