/**
 * API Route: RK Anggota [id]
 *
 * Handles GET, PATCH, DELETE for a specific RK Anggota.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveRKAnggotaRepository,
  resolveUpdateRKAnggotaUseCase,
  resolveDeleteRKAnggotaUseCase,
} from '@/application/composition/rk-anggota';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { UpdateRKAnggotaSchema } from '@/shared/validations/rk-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateRKAnggotaAccessPolicy } from '@/application/policies/access-rk-anggota-policy';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildRKAnggotaListScope } from '@/shared/utils/api-list-scope';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/rk-anggota/:id
/** GET — Detail satu resource. */
export async function GET(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    const repository = resolveRKAnggotaRepository();
    const rkAnggota = await repository.findByIdInScope(id, buildRKAnggotaListScope(session));

    if (!rkAnggota) {
      throw new NotFoundError('RK Anggota not found');
    }

    return ok(rkAnggota.toJSON());
  });
}

// PATCH /api/v1/rk-anggota/:id
/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Authorization: Check access to this RK Anggota
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError('Forbidden');
    }

    const body = await request.json();
    const validation = UpdateRKAnggotaSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const updateData = { ...validation.data };

    const isKetua = decision.context?.isKetua;
    const isOwner = decision.context?.isOwner;
    const requestedStatus = updateData.status;

    if (requestedStatus === 'DISETUJUI') {
      if (!isKetua) {
        throw new AuthorizationError(
          'Hanya Ketua Tim yang dapat menyetujui rencana kinerja',
        );
      }
    } else if (isOwner && !isKetua) {
      updateData.status = 'DIAJUKAN';
    }

    const rkAnggota = await prisma.rKAnggota.findUnique({
      where: { id },
      include: {
        proyek: {
          include: {
            rkKetua: {
              include: {
                tim: {
                  include: {
                    anggota: {
                      where: { isKetua: true, deletedAt: null },
                      include: { pegawai: true }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!rkAnggota) {
      throw new NotFoundError('RK Anggota not found');
    }

    const useCase = resolveUpdateRKAnggotaUseCase();
    const result = await useCase.execute({ id, data: updateData });

    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal memperbarui RK Anggota');
    }

    // Trigger Notifications
    if (updateData.status && updateData.status !== rkAnggota.status) {
      const { createNotification } = await import('@/application/services/notification-service');
      if (updateData.status === 'DIAJUKAN') {
        // Notify the Ketua Tim of the parent Project's team
        const ketuaTimUserId = rkAnggota.proyek?.rkKetua?.tim?.anggota?.[0]?.pegawai?.userId;
        if (ketuaTimUserId) {
          await createNotification(
            ketuaTimUserId,
            'Rencana Kinerja Anggota Diajukan',
            `Rencana Kinerja Anggota "${rkAnggota.name}" (${rkAnggota.code}) telah diajukan dan memerlukan review.`,
            '/rk-anggota'
          ).catch(err => console.error(err));
        }
      } else if (updateData.status === 'DISETUJUI' || updateData.status === 'REVISI') {
        // Notify all pegawai assigned to this RK Anggota
        const members = await prisma.anggotaRKAnggota.findMany({
          where: { rkAnggotaId: id, deletedAt: null },
          include: { pegawai: true }
        });
        const statusText = updateData.status === 'DISETUJUI' ? 'disetujui' : 'memerlukan revisi';
        for (const member of members) {
          if (member.pegawai?.userId) {
            await createNotification(
              member.pegawai.userId,
              `Rencana Kinerja Anggota ${updateData.status === 'DISETUJUI' ? 'Disetujui' : 'Perlu Revisi'}`,
              `Rencana Kinerja Anggota "${rkAnggota.name}" (${rkAnggota.code}) telah ${statusText}.`,
              '/rk-anggota'
            ).catch(err => console.error(err));
          }
        }
      }
    }

    await invalidatePlanningViews();

    return ok(result.rkAnggota?.toJSON());
  });
}

// DELETE /api/v1/rk-anggota/:id
/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Authorization: Check access to this RK Anggota
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError('Forbidden');
    }

    const useCase = resolveDeleteRKAnggotaUseCase();
    const result = await useCase.execute({ id });

    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal menghapus RK Anggota');
    }

    await invalidatePlanningViews();

    return NextResponse.json({ success: true });
  });
}
