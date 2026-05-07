import { IKegiatanRepository } from '../../repositories/IKegiatanRepository';

export interface DeleteKegiatanRequest {
  id: string;
}
export interface DeleteKegiatanResponse {
  success: boolean;
  error?: string;
}

export class DeleteKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  async execute(req: DeleteKegiatanRequest): Promise<DeleteKegiatanResponse> {
    try {
      const existing = await this.repo.findById(req.id);
      if (!existing || existing.isDeleted) {
        return { success: false, error: 'Kegiatan tidak ditemukan' };
      }
      await this.repo.softDelete(req.id);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete kegiatan',
      };
    }
  }
}
