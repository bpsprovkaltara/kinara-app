/**
 * Modul: Use case: TerimaIKUTurunan
 * Tanggung jawab: KEPALA Kab/Kota menerima IKU anak yang diturunkan apa adanya.
 *
 * Guard: IKU harus anak (statusPenurunan terisi) + aktor dari unit Kab/Kota IKU tersebut.
 */

import { IKU } from '../../entities/IKU';
import { IIKURepository } from '../../repositories/IIKURepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError, AuthorizationError, NotFoundError } from '@/core/errors/domain-error';

export interface TerimaIKUTurunanRequest {
  ikuId: string;
  actorUnitKerjaId: string;
  /** Super Admin: bertindak untuk satker mana pun (ADR 0013). */
  actorSemuaSatker?: boolean;
}

type TerimaIKUTurunanResponse = Result<{ iku: IKU }, AppError>;

/** Use case: TerimaIKUTurunanUseCase */
export class TerimaIKUTurunanUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  async execute(request: TerimaIKUTurunanRequest): Promise<TerimaIKUTurunanResponse> {
    try {
      const iku = await this.ikuRepository.findById(request.ikuId);
      if (!iku) {
        return err(new NotFoundError('IKU tidak ditemukan'));
      }

      // Validasi: hanya IKU anak yang dapat diterima
      if (iku.isInduk()) {
        return err(new AuthorizationError('IKU induk tidak perlu diterima'));
      }

      // Validasi: aktor harus dari unit yang sama dengan IKU anak
      if (!request.actorSemuaSatker && iku.unitKerjaId !== request.actorUnitKerjaId) {
        return err(new AuthorizationError('Tidak berwenang menerima IKU unit lain'));
      }

      // Transisi status via entity method (dengan guard)
      const updated = iku.terima();

      const savedIku = await this.ikuRepository.update(request.ikuId, {
        statusPenurunan: updated.statusPenurunan,
      });

      return ok({ iku: savedIku });
    } catch (error) {
      // Guard entity (mis. transisi status tidak sah → ConflictError) diteruskan apa adanya.
      if (error instanceof AppError) return err(error);
      const message = error instanceof Error ? error.message : 'Gagal menerima IKU';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
