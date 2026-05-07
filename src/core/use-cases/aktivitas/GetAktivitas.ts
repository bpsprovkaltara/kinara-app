import { Aktivitas } from '../../entities/Aktivitas';
import { IAktivitasRepository } from '../../repositories/IAktivitasRepository';

export interface GetAktivitasRequest {
  id: string;
}
export interface GetAktivitasResponse {
  success: boolean;
  aktivitas?: Aktivitas;
  error?: string;
}

export class GetAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  async execute(req: GetAktivitasRequest): Promise<GetAktivitasResponse> {
    try {
      const aktivitas = await this.repo.findById(req.id);
      if (!aktivitas || aktivitas.isDeleted) {
        return { success: false, error: 'Aktivitas tidak ditemukan' };
      }
      return { success: true, aktivitas };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get aktivitas',
      };
    }
  }
}
