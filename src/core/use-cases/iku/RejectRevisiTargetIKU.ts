/**
 * Modul: Use case: RejectRevisiTargetIKU
 * Tanggung jawab: KEPALA Prov menolak revisi target IKU anak.
 *
 * Efek: target tetap, targetUsulan dibersihkan, status DITOLAK.
 * Guard: IKU harus anak + aktor dari unit induk (Prov) + status USULAN_REVISI.
 */

import { IKU } from '../../entities/IKU';
import { IIKURepository } from '../../repositories/IIKURepository';
import { IUnitKerjaRepository } from '../../repositories/IUnitKerjaRepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError, AuthorizationError, ConflictError, NotFoundError } from '@/core/errors/domain-error';

export interface RejectRevisiTargetIKURequest {
  ikuId: string;
  actorUnitKerjaId: string;
  /** Super Admin: bertindak untuk satker mana pun (ADR 0013). */
  actorSemuaSatker?: boolean;
}

type RejectRevisiTargetIKUResponse = Result<{ iku: IKU }, AppError>;

/** Use case: RejectRevisiTargetIKUUseCase */
export class RejectRevisiTargetIKUUseCase {
  constructor(
    private ikuRepository: IIKURepository,
    private unitKerjaRepository: IUnitKerjaRepository,
  ) {}

  async execute(request: RejectRevisiTargetIKURequest): Promise<RejectRevisiTargetIKUResponse> {
    try {
      const iku = await this.ikuRepository.findById(request.ikuId);
      if (!iku) {
        return err(new NotFoundError('IKU tidak ditemukan'));
      }

      // Validasi: hanya IKU anak yang punya usulan revisi
      if (iku.isInduk()) {
        return err(new AuthorizationError('IKU induk tidak memiliki revisi target'));
      }

      // Validasi: status harus USULAN_REVISI — status yang tidak cocok adalah konflik state (409), bukan masalah izin
      if (iku.statusPenurunan !== 'USULAN_REVISI') {
        return err(new ConflictError(`Status saat ini ${iku.statusPenurunan}, bukan USULAN_REVISI`));
      }

      // Validasi: aktor harus dari unit induk (Prov)
      if (iku.unitKerjaId) {
        const kabkota = await this.unitKerjaRepository.findById(iku.unitKerjaId);
        if (!kabkota) {
          return err(new NotFoundError('Unit kerja IKU tidak ditemukan'));
        }
        if (!request.actorSemuaSatker && kabkota.indukId !== request.actorUnitKerjaId) {
          return err(new AuthorizationError('Hanya Kepala Provinsi pembina yang dapat menolak revisi'));
        }
      }

      // Transisi status via entity method (dengan guard)
      const updated = iku.tolakRevisi();

      const savedIku = await this.ikuRepository.update(request.ikuId, {
        statusPenurunan: updated.statusPenurunan,
        targetUsulan: null,
      });

      return ok({ iku: savedIku });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menolak revisi target IKU';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
