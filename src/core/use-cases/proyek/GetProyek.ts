/**
 * Modul: Use case: GetProyek
 * Tanggung jawab: Operasi bisnis Get Proyek pada domain proyek.
 */

import { Proyek } from '../../entities/Proyek';
import { IProyekRepository } from '../../repositories/IProyekRepository';

export interface GetProyekRequest {
  id: string;
}

export interface GetProyekResponse {
  success: boolean;
  proyek?: Proyek;
  error?: string;
}

/** Use case: GetProyekUseCase. */
export class GetProyekUseCase {
  constructor(private proyekRepository: IProyekRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: GetProyekRequest): Promise<GetProyekResponse> {
    try {
      const proyek = await this.proyekRepository.findById(request.id);
      if (!proyek) return { success: false, error: 'Proyek not found' };
      if (proyek.isDeleted) return { success: false, error: 'Proyek not found' };
      return { success: true, proyek };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to get proyek' };
    }
  }
}
