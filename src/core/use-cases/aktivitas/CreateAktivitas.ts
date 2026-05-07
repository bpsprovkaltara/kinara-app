import { Aktivitas } from '../../entities/Aktivitas';
import {
  IAktivitasRepository,
  CreateAktivitasDTO,
} from '../../repositories/IAktivitasRepository';

export interface CreateAktivitasRequest extends CreateAktivitasDTO {}

export interface CreateAktivitasResponse {
  success: boolean;
  aktivitas?: Aktivitas;
  error?: string;
}

export class CreateAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  async execute(req: CreateAktivitasRequest): Promise<CreateAktivitasResponse> {
    try {
      if (req.code) {
        const exists = await this.repo.codeExists(req.kegiatanRKAnggotaId, req.code);
        if (exists) {
          return { success: false, error: 'Kode aktivitas sudah dipakai' };
        }
      }
      const aktivitas = await this.repo.create(req);
      return { success: true, aktivitas };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create aktivitas',
      };
    }
  }
}
