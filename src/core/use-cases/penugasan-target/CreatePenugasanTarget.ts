/**
 * Modul: Use case: CreatePenugasanTarget
 * Tanggung jawab: Ketua Tim Prov membuat penugasan target ke Tim Kab/Kota turunan.
 *
 * Guard: aktor harus ketua sumberTim + sumberTim harus induk dari targetTim.
 */

import { PenugasanTarget } from '../../entities/PenugasanTarget';
import { IPenugasanTargetRepository, CreatePenugasanTargetDTO } from '../../repositories/IPenugasanTargetRepository';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError, AuthorizationError, ValidationError } from '@/core/errors/domain-error';

export interface CreatePenugasanTargetRequest extends Omit<CreatePenugasanTargetDTO, 'assignedById'> {
  actorPegawaiId: string;
}

type CreatePenugasanTargetResponse = Result<{ penugasanTarget: PenugasanTarget }, AppError>;

/** Use case: CreatePenugasanTargetUseCase */
export class CreatePenugasanTargetUseCase {
  constructor(
    private repository: IPenugasanTargetRepository,
    private prisma: PrismaClient,
  ) {}

  async execute(request: CreatePenugasanTargetRequest): Promise<CreatePenugasanTargetResponse> {
    try {
      // 1. Validasi: aktor harus ketua sumberTim
      const sumberMembership = await this.prisma.anggotaTim.findFirst({
        where: {
          timId: request.sumberTimId,
          pegawaiId: request.actorPegawaiId,
          isKetua: true,
          deletedAt: null,
        },
      });
      if (!sumberMembership) {
        return err(new AuthorizationError('Hanya Ketua Tim Sumber yang dapat membuat penugasan target'));
      }

      // 2. Validasi: sumberTim harus induk dari targetTim
      const targetTim = await this.prisma.tim.findUnique({
        where: { id: request.targetTimId },
        select: { id: true, indukTimId: true },
      });
      if (!targetTim) {
        return err(new ValidationError('Tim target tidak ditemukan'));
      }
      if (targetTim.indukTimId !== request.sumberTimId) {
        return err(new AuthorizationError('Tim target bukan turunan dari Tim sumber'));
      }

      // 3. Buat penugasan target
      const penugasanTarget = await this.repository.create({
        ...request,
        assignedById: request.actorPegawaiId,
      });

      return ok({ penugasanTarget });
    } catch (error) {
      // Error domain (mis. ConflictError dari guard entity) dipertahankan agar tidak jadi 500
      if (error instanceof AppError) return err(error);
      const message = error instanceof Error ? error.message : 'Gagal membuat penugasan target';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
