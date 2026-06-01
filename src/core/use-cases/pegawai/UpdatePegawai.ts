/**
 * Use Case: Update Pegawai
 *
 * Business logic for updating pegawai data (not email/password).
 */

import { Pegawai } from "../../entities/Pegawai";
import {
  IPegawaiRepository,
  UpdatePegawaiDTO,
} from "../../repositories/IPegawaiRepository";

export interface UpdatePegawaiRequest {
  id: string;
  data: UpdatePegawaiDTO;
}

export interface UpdatePegawaiResponse {
  success: boolean;
  pegawai?: Pegawai;
  error?: string;
}

/** Use case: UpdatePegawaiUseCase. */
export class UpdatePegawaiUseCase {
  constructor(private pegawaiRepository: IPegawaiRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdatePegawaiRequest): Promise<UpdatePegawaiResponse> {
    try {
      const existing = await this.pegawaiRepository.findById(request.id);
      if (!existing) {
        return {
          success: false,
          error: "Pegawai tidak ditemukan",
        };
      }

      if (existing.isDeleted) {
        return {
          success: false,
          error: "Tidak dapat mengubah pegawai yang sudah dihapus",
        };
      }

      // Business Rule: If NIP BPS is being changed, ensure uniqueness
      if (request.data.nipBps && request.data.nipBps !== existing.nipBps) {
        const nipBpsExists = await this.pegawaiRepository.nipBpsExists(
          request.data.nipBps,
          request.id,
        );
        if (nipBpsExists) {
          return {
            success: false,
            error: "NIP BPS sudah terdaftar",
          };
        }
      }

      // Business Rule: If email is being changed, ensure uniqueness
      if (request.data.email && request.data.email !== existing.email) {
        const emailExists = await this.pegawaiRepository.emailExists(
          request.data.email,
          request.id,
        );
        if (emailExists) {
          return {
            success: false,
            error: "Email sudah terdaftar",
          };
        }
      }

      const pegawai = await this.pegawaiRepository.update(
        request.id,
        request.data,
      );

      return {
        success: true,
        pegawai,
      };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengubah data pegawai",
      };
    }
  }
}
