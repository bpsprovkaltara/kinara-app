import { IAktivitasRepository } from '../../repositories/IAktivitasRepository';

export interface DeleteAktivitasRequest {
  id: string;
}
export interface DeleteAktivitasResponse {
  success: boolean;
  error?: string;
}

export class DeleteAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  async execute(req: DeleteAktivitasRequest): Promise<DeleteAktivitasResponse> {
    try {
      const existing = await this.repo.findById(req.id);
      if (!existing || existing.isDeleted) {
        return { success: false, error: 'Aktivitas tidak ditemukan' };
      }
      await this.repo.softDelete(req.id);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete aktivitas',
      };
    }
  }
}
