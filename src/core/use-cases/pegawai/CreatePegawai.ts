/**
 * Use Case: Create Pegawai
 *
 * Business logic for creating a new pegawai with associated User account.
 */

import { Pegawai } from "../../entities/Pegawai";
import {
  IPegawaiRepository,
  CreatePegawaiDTO,
} from "../../repositories/IPegawaiRepository";

export interface CreatePegawaiRequest extends CreatePegawaiDTO {}

export interface CreatePegawaiResponse {
  success: boolean;
  pegawai?: Pegawai;
  error?: string;
}

/** Use case: CreatePegawaiUseCase. */
export class CreatePegawaiUseCase {
  constructor(private pegawaiRepository: IPegawaiRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreatePegawaiRequest): Promise<CreatePegawaiResponse> {
    try {
      // Business Rule: NIP must be unique
      const nipExists = await this.pegawaiRepository.nipExists(request.nip);
      if (nipExists) {
        return {
          success: false,
          error: "NIP sudah terdaftar",
        };
      }

      // Business Rule: NIP BPS must be unique (if provided)
      if (request.nipBps) {
        const nipBpsExists = await this.pegawaiRepository.nipBpsExists(
          request.nipBps,
        );
        if (nipBpsExists) {
          return {
            success: false,
            error: "NIP BPS sudah terdaftar",
          };
        }
      }

      // Business Rule: Email must be unique
      const emailExists = await this.pegawaiRepository.emailExists(
        request.email,
      );
      if (emailExists) {
        return {
          success: false,
          error: "Email sudah terdaftar",
        };
      }

      const pegawai = await this.pegawaiRepository.create(request);

      return {
        success: true,
        pegawai,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Gagal membuat pegawai",
      };
    }
  }
}
