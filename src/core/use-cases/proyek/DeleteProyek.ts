/**
 * Modul: Use case: DeleteProyek
 * Tanggung jawab: Operasi bisnis Delete Proyek pada domain proyek.
 */

import { IProyekRepository } from '../../repositories/IProyekRepository';

export interface DeleteProyekRequest {
  id: string;
}

export interface DeleteProyekResponse {
  success: boolean;
  error?: string;
}

/** Use case: DeleteProyekUseCase. */
export class DeleteProyekUseCase {
  constructor(private proyekRepository: IProyekRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: DeleteProyekRequest): Promise<DeleteProyekResponse> {
    try {
      const proyek = await this.proyekRepository.findById(request.id);
      if (!proyek) return { success: false, error: 'Proyek not found' };
      if (proyek.isDeleted) return { success: false, error: 'Proyek is already deleted' };
      await this.proyekRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to delete proyek' };
    }
  }
}
