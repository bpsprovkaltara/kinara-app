/**
 * Modul: Use case: UpdatePegawai
 * Tanggung jawab: Mengubah data pegawai tanpa menyentuh email autentikasi
 *   atau password.
 */

import {
  IPegawaiRepository,
  UpdatePegawaiDTO,
} from "../../repositories/IPegawaiRepository";
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdatePegawaiRequest {
  id: string;
  data: UpdatePegawaiDTO;
  /** User id aktor untuk audit trail (ADR 0003) — opsional agar pemanggil
   *  lama tetap valid; tanpa actorId tidak ada baris ActivityLog. */
  actorId?: string;
}

/** Use case: UpdatePegawaiUseCase. */
export class UpdatePegawaiUseCase {
  constructor(private pegawaiRepository: IPegawaiRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdatePegawaiRequest) {
    try {
      const existing = await this.pegawaiRepository.findById(request.id);
      if (!existing) {
        return err(domainErrorFromMessage("Pegawai tidak ditemukan"));
      }

      if (existing.isDeleted) {
        return err(domainErrorFromMessage("Tidak dapat mengubah pegawai yang sudah dihapus"));
      }

      // Aturan bisnis: perubahan NIP BPS harus tetap unik.
      if (request.data.nipBps && request.data.nipBps !== existing.nipBps) {
        const nipBpsExists = await this.pegawaiRepository.nipBpsExists(
          request.data.nipBps,
          request.id,
        );
        if (nipBpsExists) {
          return err(domainErrorFromMessage("NIP BPS sudah terdaftar"));
        }
      }

      // Aturan bisnis: perubahan email harus tetap unik.
      if (request.data.email && request.data.email !== existing.email) {
        const emailExists = await this.pegawaiRepository.emailExists(
          request.data.email,
          request.id,
        );
        if (emailExists) {
          return err(domainErrorFromMessage("Email sudah terdaftar"));
        }
      }

      const pegawai = await this.pegawaiRepository.update(
        request.id,
        request.data,
        request.actorId,
      );

      return ok({ pegawai });
    } catch (error) {
      return err(unexpectedDomainError(error, "Gagal mengubah data pegawai"));
    }
  }
}
