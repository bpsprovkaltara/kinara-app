/**
 * Modul: Use case: TerimaPenugasanTarget
 * Tanggung jawab: Ketua Tim Kab/Kota menerima penugasan target apa adanya.
 *
 * Guard: aktor harus ketua targetTim.
 */

import { PenugasanTarget } from '../../entities/PenugasanTarget';
import { IPenugasanTargetRepository } from '../../repositories/IPenugasanTargetRepository';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError, AuthorizationError, NotFoundError } from '@/core/errors/domain-error';

export interface TerimaPenugasanTargetRequest {
  penugasanTargetId: string;
  actorPegawaiId: string;
}

type TerimaPenugasanTargetResponse = Result<{ penugasanTarget: PenugasanTarget }, AppError>;

/** Use case: TerimaPenugasanTargetUseCase */
export class TerimaPenugasanTargetUseCase {
  constructor(
    private repository: IPenugasanTargetRepository,
    private prisma: PrismaClient,
  ) {}

  async execute(request: TerimaPenugasanTargetRequest): Promise<TerimaPenugasanTargetResponse> {
    try {
      const pt = await this.repository.findById(request.penugasanTargetId);
      if (!pt) {
        return err(new NotFoundError('Penugasan target tidak ditemukan'));
      }

      // Validasi: aktor harus ketua targetTim
      const membership = await this.prisma.anggotaTim.findFirst({
        where: {
          timId: pt.targetTimId,
          pegawaiId: request.actorPegawaiId,
          isKetua: true,
          deletedAt: null,
        },
      });
      if (!membership) {
        return err(new AuthorizationError('Hanya Ketua Tim Target yang dapat menerima penugasan'));
      }

      // Transisi status via entity method
      const updated = pt.terima();

      const saved = await this.repository.update(request.penugasanTargetId, {
        status: updated.status,
      });

      return ok({ penugasanTarget: saved });
    } catch (error) {
      // Error domain (mis. ConflictError dari guard entity) dipertahankan agar tidak jadi 500
      if (error instanceof AppError) return err(error);
      const message = error instanceof Error ? error.message : 'Gagal menerima penugasan target';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
