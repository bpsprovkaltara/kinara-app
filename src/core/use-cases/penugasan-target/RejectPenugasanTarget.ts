/**
 * Modul: Use case: RejectPenugasanTarget
 * Tanggung jawab: Ketua Tim Prov menolak revisi target penugasan.
 *
 * Guard: aktor harus ketua sumberTim.
 * Efek: targetNilai tetap, targetUsulan dibersihkan, status DITOLAK.
 */

import { PenugasanTarget } from '../../entities/PenugasanTarget';
import { IPenugasanTargetRepository } from '../../repositories/IPenugasanTargetRepository';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';

export interface RejectPenugasanTargetRequest {
  penugasanTargetId: string;
  actorPegawaiId: string;
}

type RejectPenugasanTargetResponse = Result<{ penugasanTarget: PenugasanTarget }, AppError>;

/** Use case: RejectPenugasanTargetUseCase */
export class RejectPenugasanTargetUseCase {
  constructor(
    private repository: IPenugasanTargetRepository,
    private prisma: PrismaClient,
  ) {}

  async execute(request: RejectPenugasanTargetRequest): Promise<RejectPenugasanTargetResponse> {
    try {
      const pt = await this.repository.findById(request.penugasanTargetId);
      if (!pt) {
        return err(new NotFoundError('Penugasan target tidak ditemukan'));
      }

      // Validasi: aktor harus ketua sumberTim
      const membership = await this.prisma.anggotaTim.findFirst({
        where: {
          timId: pt.sumberTimId,
          pegawaiId: request.actorPegawaiId,
          isKetua: true,
          deletedAt: null,
        },
      });
      if (!membership) {
        return err(new AuthorizationError('Hanya Ketua Tim Sumber yang dapat menolak revisi'));
      }

      // Transisi status via entity method
      const updated = pt.tolakRevisi();

      const saved = await this.repository.update(request.penugasanTargetId, {
        targetUsulan: null,
        status: updated.status,
      });

      return ok({ penugasanTarget: saved });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menolak revisi penugasan target';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
