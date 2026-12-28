/**
 * Modul: Use case: TurunkanIKU
 * Tanggung jawab: KEPALA Prov menurunkan IKU ke semua satker Kab/Kota turunan.
 *
 * Logika:
 * 1. Validasi aktor = KEPALA Prov, IKU adalah milik unit Prov (indukIkuId = null).
 * 2. Ambil semua UnitKerja dengan indukId == iku.unitKerjaId.
 * 3. Untuk tiap Kab/Kota yang belum punya IKU anak dari IKU ini (idempoten):
 *    buat IKU anak dengan target seed identik, status DITUGASKAN.
 * 4. Re-run aman: yang sudah ada di-skip, tidak menimpa target yang disesuaikan.
 */

import { IKU } from '../../entities/IKU';
import { IIKURepository } from '../../repositories/IIKURepository';
import { IUnitKerjaRepository } from '../../repositories/IUnitKerjaRepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError, AuthorizationError, NotFoundError } from '@/core/errors/domain-error';

export interface TurunkanIKURequest {
  ikuId: string;
  /** pegawaiId aktor (KEPALA Prov) */
  actorPegawaiId: string;
  /** unitKerjaId aktor (harus sama dengan IKU.unitKerjaId) */
  actorUnitKerjaId: string;
  /** Super Admin: bertindak untuk satker mana pun (ADR 0013). */
  actorSemuaSatker?: boolean;
}

type TurunkanIKUValue = {
  created: IKU[];
  skipped: number;
};

type TurunkanIKUResponse = Result<TurunkanIKUValue, AppError>;

/** Use case: TurunkanIKUUseCase */
export class TurunkanIKUUseCase {
  constructor(
    private ikuRepository: IIKURepository,
    private unitKerjaRepository: IUnitKerjaRepository,
  ) {}

  async execute(request: TurunkanIKURequest): Promise<TurunkanIKUResponse> {
    try {
      // 1. Ambil IKU induk
      const iku = await this.ikuRepository.findById(request.ikuId);
      if (!iku) {
        return err(new NotFoundError('IKU tidak ditemukan'));
      }

      // 2. Validasi: IKU harus milik unit Prov (tidak punya induk)
      if (!iku.isInduk()) {
        return err(new AuthorizationError('Hanya IKU induk (Provinsi) yang dapat diturunkan'));
      }

      // 3. Validasi: aktor harus berasal dari unit yang sama dengan IKU
      if (!request.actorSemuaSatker && iku.unitKerjaId && iku.unitKerjaId !== request.actorUnitKerjaId) {
        return err(new AuthorizationError('IKU bukan milik unit kerja aktor'));
      }

      // 4. Ambil semua satker turunan langsung (Kab/Kota)
      const turunan = await this.unitKerjaRepository.findTurunan(iku.unitKerjaId ?? request.actorUnitKerjaId);

      if (turunan.length === 0) {
        return ok({ created: [], skipped: 0 });
      }

      // 5. Buat IKU anak untuk tiap Kab/Kota yang belum ada (idempoten)
      const created: IKU[] = [];
      let skipped = 0;

      for (const kabkota of turunan) {
        // Cek apakah sudah ada IKU anak untuk unit ini
        const existing = await this.ikuRepository.findChildByUnit(iku.id, kabkota.id);
        if (existing) {
          skipped++;
          continue;
        }

        // Buat IKU anak dengan target seed identik induk
        const anakIku = await this.ikuRepository.create({
          periodeId: iku.periodeId,
          unitKerjaId: kabkota.id,
          code: iku.code,
          name: iku.name,
          description: iku.description,
          target: iku.target,
          sortOrder: iku.sortOrder,
          indukIkuId: iku.id,
          statusPenurunan: 'DITUGASKAN',
          assignedById: request.actorPegawaiId,
          assignedAt: new Date(),
        });

        created.push(anakIku);
      }

      return ok({ created, skipped });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menurunkan IKU';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
