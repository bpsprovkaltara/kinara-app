/**
 * Modul: Use case: AjukanRevisiTargetIKU
 * Tanggung jawab: KEPALA Kab/Kota mengajukan revisi target IKU anak.
 *
 * Efek: statusPenurunan → USULAN_REVISI, targetUsulan terisi.
 * Guard: IKU harus anak + aktor dari unit IKU + status boleh revisi.
 */

import { IKU } from '../../entities/IKU';
import { IIKURepository } from '../../repositories/IIKURepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError, AuthorizationError, NotFoundError, ValidationError } from '@/core/errors/domain-error';

export interface AjukanRevisiTargetIKURequest {
  ikuId: string;
  targetUsulan: number;
  actorUnitKerjaId: string;
  /** Super Admin: bertindak untuk satker mana pun (ADR 0013). */
  actorSemuaSatker?: boolean;
}

type AjukanRevisiTargetIKUResponse = Result<{ iku: IKU }, AppError>;

/** Use case: AjukanRevisiTargetIKUUseCase */
export class AjukanRevisiTargetIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  async execute(request: AjukanRevisiTargetIKURequest): Promise<AjukanRevisiTargetIKUResponse> {
    try {
      const iku = await this.ikuRepository.findById(request.ikuId);
      if (!iku) {
        return err(new NotFoundError('IKU tidak ditemukan'));
      }

      // Validasi: hanya IKU anak yang dapat mengajukan revisi
      if (iku.isInduk()) {
        return err(new AuthorizationError('IKU induk tidak dapat mengajukan revisi'));
      }

      // Validasi: aktor harus dari unit yang sama dengan IKU anak
      if (!request.actorSemuaSatker && iku.unitKerjaId !== request.actorUnitKerjaId) {
        return err(new AuthorizationError('Tidak berwenang mengajukan revisi IKU unit lain'));
      }

      // Validasi: targetUsulan harus antara 0 dan 100
      if (request.targetUsulan < 0 || request.targetUsulan > 100) {
        return err(new ValidationError('Target usulan harus antara 0 dan 100'));
      }

      // Transisi status via entity method (dengan guard)
      const updated = iku.ajukanRevisi(request.targetUsulan);

      const savedIku = await this.ikuRepository.update(request.ikuId, {
        statusPenurunan: updated.statusPenurunan,
        targetUsulan: updated.targetUsulan,
      });

      return ok({ iku: savedIku });
    } catch (error) {
      // Guard entity (mis. transisi status tidak sah → ConflictError) diteruskan apa adanya.
      if (error instanceof AppError) return err(error);
      const message = error instanceof Error ? error.message : 'Gagal mengajukan revisi target IKU';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
