/**
 * Modul: Use case: UpdateProyek
 * Tanggung jawab: Operasi bisnis Update Proyek pada domain proyek.
 */

import { Proyek } from '../../entities/Proyek';
import { IProyekRepository, UpdateProyekDTO } from '../../repositories/IProyekRepository';

export interface UpdateProyekRequest {
  id: string;
  data: UpdateProyekDTO;
}

export interface UpdateProyekResponse {
  success: boolean;
  proyek?: Proyek;
  error?: string;
}

/** Use case: UpdateProyekUseCase. */
export class UpdateProyekUseCase {
  constructor(private proyekRepository: IProyekRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateProyekRequest): Promise<UpdateProyekResponse> {
    try {
      const existing = await this.proyekRepository.findById(request.id);
      if (!existing) return { success: false, error: 'Proyek not found' };
      if (existing.isDeleted) return { success: false, error: 'Cannot update deleted proyek' };

      // Validate code uniqueness if code is being changed
      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.proyekRepository.codeExists(
          existing.rkKetuaId,
          request.data.code,
          request.id
        );

        if (codeExists) {
          return { success: false, error: 'Proyek code already exists' };
        }
      }

      const proyek = await this.proyekRepository.update(request.id, request.data);
      return { success: true, proyek };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to update proyek' };
    }
  }
}
