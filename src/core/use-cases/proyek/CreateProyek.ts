/**
 * Modul: Use case: CreateProyek
 * Tanggung jawab: Operasi bisnis Create Proyek pada domain proyek.
 */

import { Proyek } from '../../entities/Proyek';
import { IProyekRepository, CreateProyekDTO } from '../../repositories/IProyekRepository';

export interface CreateProyekRequest {
  rkKetuaId: string;
  picId: string;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  startDate?: Date;
  endDate?: Date;
  sortOrder?: number;
}

export interface CreateProyekResponse {
  success: boolean;
  proyek?: Proyek;
  error?: string;
}

/** Use case: CreateProyekUseCase. */
export class CreateProyekUseCase {
  constructor(private proyekRepository: IProyekRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreateProyekRequest): Promise<CreateProyekResponse> {
    try {
      // Only validate if code is provided (otherwise auto-generated in repo)
      if (request.code) {
        const codeExists = await this.proyekRepository.codeExists(
          request.rkKetuaId,
          request.code
        );
        if (codeExists) {
          return {
            success: false,
            error: 'Proyek code already exists in this RK Ketua',
          };
        }
      }

      if (request.startDate && request.endDate && request.startDate > request.endDate) {
        return {
          success: false,
          error: 'Start date must be before end date',
        };
      }

      const proyek = await this.proyekRepository.create(request);
      return { success: true, proyek };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to create proyek' };
    }
  }
}
