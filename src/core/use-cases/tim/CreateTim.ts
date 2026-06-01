/**
 * Modul: Use case: CreateTim
 * Tanggung jawab: Operasi bisnis Create Tim pada domain tim.
 */

import { Tim } from '../../entities/Tim';
import { ITimRepository } from '../../repositories/ITimRepository';
import { IIKURepository } from '../../repositories/IIKURepository';
import { IPegawaiRepository } from '../../repositories/IPegawaiRepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';
import { ValidationError } from '@/application/errors/ValidationError';
import { NotFoundError } from '@/application/errors/NotFoundError';

export interface CreateTimRequest {
  name: string;
  description?: string;
  isActive?: boolean;
  ikuIds: string[];
  ketuaPegawaiId: string;
}

type CreateTimValue = { tim: Tim };
type CreateTimResponse = Result<CreateTimValue, AppError> & {
  success: boolean;
  tim?: Tim;
  error?: string;
};

/** Use case: CreateTimUseCase. */
export class CreateTimUseCase {
  constructor(
    private timRepository: ITimRepository,
    private ikuRepository: IIKURepository,
    private pegawaiRepository: IPegawaiRepository,
  ) { }

  /** Menjalankan logika use case. */
  async execute(request: CreateTimRequest): Promise<CreateTimResponse> {
    try {
      if (!request.ikuIds || request.ikuIds.length === 0) {
        const e = new ValidationError('Tim harus mengampu minimal 1 IKU');
        return { ...err(e), success: false, error: e.message } as CreateTimResponse;
      }

      for (const ikuId of request.ikuIds) {
        const iku = await this.ikuRepository.findById(ikuId);
        if (!iku) {
          const e = new NotFoundError(`IKU ${ikuId} tidak ditemukan`);
          return { ...err(e), success: false, error: e.message } as CreateTimResponse;
        }
      }

      const ketua = await this.pegawaiRepository.findById(request.ketuaPegawaiId);
      if (!ketua) {
        const e = new NotFoundError(`Pegawai ketua ${request.ketuaPegawaiId} tidak ditemukan`);
        return { ...err(e), success: false, error: e.message } as CreateTimResponse;
      }

      const tim = await this.timRepository.create(request);
      return { ...ok({ tim }), success: true, tim } as CreateTimResponse;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create tim';
      return { ...err(new AppError('APPLICATION_ERROR', message)), success: false, error: message } as CreateTimResponse;
    }
  }
}
