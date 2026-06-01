/**
 * Use Case: Get Pegawai
 *
 * Business logic for retrieving a pegawai by ID.
 */

import { Pegawai } from '../../entities/Pegawai';
import { IPegawaiRepository } from '../../repositories/IPegawaiRepository';

export interface GetPegawaiRequest {
  id: string;
}

export interface GetPegawaiResponse {
  success: boolean;
  pegawai?: Pegawai;
  error?: string;
}

/** Use case: GetPegawaiUseCase. */
export class GetPegawaiUseCase {
  constructor(private pegawaiRepository: IPegawaiRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: GetPegawaiRequest): Promise<GetPegawaiResponse> {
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
          error: 'Pegawai tidak ditemukan',
        };
      }

      return {
        success: true,
        pegawai,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Gagal mengambil data pegawai',
      };
    }
  }
}
