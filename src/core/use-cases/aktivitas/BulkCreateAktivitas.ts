import { Aktivitas } from '../../entities/Aktivitas';
import {
  IAktivitasRepository,
  CreateAktivitasDTO,
} from '../../repositories/IAktivitasRepository';

export interface BulkCreateAktivitasRequest {
  tasks: CreateAktivitasDTO[];
}
export interface BulkCreateAktivitasResponse {
  success: boolean;
  data?: Aktivitas[];
  error?: string;
}

export class BulkCreateAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  async execute(req: BulkCreateAktivitasRequest): Promise<BulkCreateAktivitasResponse> {
    try {
      const data = await this.repo.createMany(req.tasks);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to bulk create aktivitas',
      };
    }
  }
}
