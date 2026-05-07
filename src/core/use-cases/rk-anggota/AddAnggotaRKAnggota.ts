import { IAnggotaRKAnggotaRepository } from '../../repositories/IAnggotaRKAnggotaRepository';
import { AnggotaRKAnggota } from '../../entities/AnggotaRKAnggota';

export interface AddAnggotaRKAnggotaRequest {
  rkAnggotaId: string;
  pegawaiIds: string[];
}

export interface AddAnggotaRKAnggotaResponse {
  success: boolean;
  anggota?: AnggotaRKAnggota[];
  error?: string;
}

export class AddAnggotaRKAnggotaUseCase {
  constructor(private repo: IAnggotaRKAnggotaRepository) {}

  async execute(req: AddAnggotaRKAnggotaRequest): Promise<AddAnggotaRKAnggotaResponse> {
    try {
      const anggota = await this.repo.add(req);
      return { success: true, anggota };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to add anggota',
      };
    }
  }
}
