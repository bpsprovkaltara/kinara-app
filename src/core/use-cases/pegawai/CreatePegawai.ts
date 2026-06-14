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
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface CreatePegawaiRequest extends CreatePegawaiDTO {}


/** Use case: CreatePegawaiUseCase. */
export class CreatePegawaiUseCase {
  constructor(private pegawaiRepository: IPegawaiRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreatePegawaiRequest) {
    try {
      // Business Rule: NIP must be unique
      const nipExists = await this.pegawaiRepository.nipExists(request.nip);
      if (nipExists) {
        return err(domainErrorFromMessage("NIP sudah terdaftar"));
      }

      // Business Rule: NIP BPS must be unique (if provided)
      if (request.nipBps) {
        const nipBpsExists = await this.pegawaiRepository.nipBpsExists(
          request.nipBps,
        );
        if (nipBpsExists) {
          return err(domainErrorFromMessage("NIP BPS sudah terdaftar"));
        }
      }

      // Business Rule: Email must be unique
      const emailExists = await this.pegawaiRepository.emailExists(
        request.email,
      );
      if (emailExists) {
        return err(domainErrorFromMessage("Email sudah terdaftar"));
      }

      const pegawai = await this.pegawaiRepository.create(request);

      return ok({ pegawai });
    } catch (error) {
      return err(unexpectedDomainError(error, "Gagal membuat pegawai"));
    }
  }
}
