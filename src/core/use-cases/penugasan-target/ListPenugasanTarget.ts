/**
 * Modul: Use case: ListPenugasanTarget
 * Tanggung jawab: Daftar penugasan target berdasarkan filter sumberTimId/targetTimId.
 */

import { PenugasanTarget } from '../../entities/PenugasanTarget';
import { IPenugasanTargetRepository, PenugasanTargetFilters } from '../../repositories/IPenugasanTargetRepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/core/errors/domain-error';

export interface ListPenugasanTargetRequest {
  filters?: PenugasanTargetFilters;
}

type ListPenugasanTargetResponse = Result<{ data: PenugasanTarget[]; total: number }, AppError>;

/** Use case: ListPenugasanTargetUseCase */
export class ListPenugasanTargetUseCase {
  constructor(private repository: IPenugasanTargetRepository) {}

  async execute(request: ListPenugasanTargetRequest): Promise<ListPenugasanTargetResponse> {
    try {
      const data = await this.repository.findAll(request.filters);
      const total = await this.repository.count(request.filters);
      return ok({ data, total });
    } catch (error) {
      // Error domain (mis. ConflictError dari guard entity) dipertahankan agar tidak jadi 500
      if (error instanceof AppError) return err(error);
      const message = error instanceof Error ? error.message : 'Gagal mengambil daftar penugasan target';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
