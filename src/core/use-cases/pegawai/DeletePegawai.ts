/**
 * Use Case: Delete Pegawai
 *
 * Business logic for soft-deleting a pegawai and deactivating their user account.
 */

import { IPegawaiRepository } from '../../repositories/IPegawaiRepository';

export interface DeletePegawaiRequest {
  id: string;
}

export interface DeletePegawaiResponse {
  success: boolean;
  error?: string;
}

/** Use case: DeletePegawaiUseCase. */
export class DeletePegawaiUseCase {
  constructor(private pegawaiRepository: IPegawaiRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: DeletePegawaiRequest): Promise<DeletePegawaiResponse> {
    try {
      const pegawai = await this.pegawaiRepository.findById(request.id);
      if (!pegawai) {
        return {
          success: false,
          error: 'Pegawai tidak ditemukan',
        };
      }

      if (pegawai.isDeleted) {
        return {
          success: false,
          error: 'Pegawai sudah dihapus',
        };
      }

      await this.pegawaiRepository.softDelete(request.id);

      return {
        success: true,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Gagal menghapus pegawai',
      };
    }
  }
}
