/**
 * Modul: Use case: ApprovePenugasanTarget
 * Tanggung jawab: Ketua Tim Prov menyetujui revisi target penugasan.
 *
 * Guard: aktor harus ketua sumberTim.
 * Efek: targetNilai := targetUsulan, status DISETUJUI.
 */

import { PenugasanTarget } from '../../entities/PenugasanTarget';
import { IPenugasanTargetRepository } from '../../repositories/IPenugasanTargetRepository';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError, AuthorizationError, NotFoundError } from '@/core/errors/domain-error';

export interface ApprovePenugasanTargetRequest {
  penugasanTargetId: string;
  actorPegawaiId: string;
}

type ApprovePenugasanTargetResponse = Result<{ penugasanTarget: PenugasanTarget }, AppError>;

/** Use case: ApprovePenugasanTargetUseCase */
export class ApprovePenugasanTargetUseCase {
  constructor(
    private repository: IPenugasanTargetRepository,
    private prisma: PrismaClient,
  ) {}

  async execute(request: ApprovePenugasanTargetRequest): Promise<ApprovePenugasanTargetResponse> {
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
        return err(new AuthorizationError('Hanya Ketua Tim Sumber yang dapat menyetujui revisi'));
      }

      // Transisi status via entity method
      const updated = pt.setujuiRevisi(request.actorPegawaiId);

      const saved = await this.repository.update(request.penugasanTargetId, {
        targetNilai: updated.targetNilai,
        targetUsulan: null,
        status: updated.status,
        approvedById: updated.approvedById,
        approvedAt: updated.approvedAt,
      });

      return ok({ penugasanTarget: saved });
    } catch (error) {
      // Error domain (mis. ConflictError dari guard entity) dipertahankan agar tidak jadi 500
      if (error instanceof AppError) return err(error);
      const message = error instanceof Error ? error.message : 'Gagal menyetujui revisi penugasan target';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
