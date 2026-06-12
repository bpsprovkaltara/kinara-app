/**
 * API Route: RK Ketua [id]
 *
 * Handles GET, PATCH, DELETE for a specific RK Ketua.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveRKKetuaRepository,
  resolveUpdateRKKetuaUseCase,
  resolveDeleteRKKetuaUseCase,
} from '@/application/composition/rk-ketua';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { UpdateRKKetuaSchema } from '@/shared/validations/rk-ketua.validation';
import { auth } from '@/infrastructure/auth/auth';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildRKKetuaListScope } from '@/shared/utils/api-list-scope';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/rk-ketua/:id
/** GET — Detail satu resource. */
export async function GET(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const repository = resolveRKKetuaRepository();
    const rkKetua = await repository.findByIdInScope(id, buildRKKetuaListScope(session));

    if (!rkKetua) {
      throw new NotFoundError('RK Ketua not found');
    }

    return ok(rkKetua.toJSON());
  });
}

// PATCH /api/v1/rk-ketua/:id
/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const pegawaiId = (session.user as any)?.pegawai?.id;
    const role = (session.user as any)?.pegawai?.role;
    // isPPK: satu-satunya role yang boleh menyetujui atau meminta revisi RK Ketua
    const isPPK = role === 'PPK';
    const isAdmin = role === 'ADMIN_HR' || role === 'PPK';

    const body = await request.json();
    const validation = UpdateRKKetuaSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const rkKetua = await prisma.rKKetua.findUnique({
      where: { id },
      include: {
        tim: {
          include: {
            anggota: {
              where: { pegawaiId, isKetua: true, deletedAt: null }
            }
          }
        }
      }
    });

    if (!rkKetua) {
      throw new NotFoundError('RK Ketua not found');
    }

    const isOwner = rkKetua.tim.anggota.length > 0;

    if (!isAdmin && !isOwner) {
      throw new AuthorizationError('Forbidden');
    }

    const updateData = { ...validation.data };
    const requestedStatus = updateData.status;

    if (requestedStatus === 'DISETUJUI' || requestedStatus === 'REVISI') {
      // Hanya PPK yang boleh menyetujui atau meminta revisi
      if (!isPPK) {
        throw new AuthorizationError(
          'Hanya PPK yang dapat menyetujui atau meminta revisi rencana kinerja ketua',
        );
      }
    } else if (isOwner && !isAdmin) {
      updateData.status = 'DIAJUKAN';
    }

    const useCase = resolveUpdateRKKetuaUseCase();
    const result = await useCase.execute({ id, data: updateData });

    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal memperbarui RK Ketua');
    }

    if (updateData.status && updateData.status !== rkKetua.status) {
      const { createNotification } = await import('@/application/services/notification-service');
      if (updateData.status === 'DIAJUKAN') {
        // Notifikasi pengajuan hanya dikirim ke PPK — approver satu-satunya
        const admins = await prisma.pegawai.findMany({
          where: { role: 'PPK', deletedAt: null },
          select: { userId: true }
        });
        for (const admin of admins) {
          if (admin.userId) {
            await createNotification(
              admin.userId,
              'Rencana Kinerja Ketua Diajukan',
              `Rencana Kinerja Ketua "${rkKetua.name}" (${rkKetua.code}) telah diajukan dan memerlukan review.`,
              '/rk-ketua'
            ).catch(err => console.error(err));
          }
        }
      } else if (updateData.status === 'DISETUJUI' || updateData.status === 'REVISI') {
        const ketua = await prisma.anggotaTim.findFirst({
          where: { timId: rkKetua.timId, isKetua: true, deletedAt: null },
          select: { pegawai: { select: { userId: true } } }
        });
        const ownerUserId = ketua?.pegawai?.userId;
        if (ownerUserId) {
          const statusText = updateData.status === 'DISETUJUI' ? 'disetujui' : 'memerlukan revisi';
          await createNotification(
            ownerUserId,
            `Rencana Kinerja Ketua ${updateData.status === 'DISETUJUI' ? 'Disetujui' : 'Perlu Revisi'}`,
            `Rencana Kinerja Ketua "${rkKetua.name}" (${rkKetua.code}) telah ${statusText}.`,
            '/rk-ketua'
          ).catch(err => console.error(err));
        }
      }
    }

    await invalidatePlanningViews();

    return ok(result.rkKetua?.toJSON());
  });
}

// DELETE /api/v1/rk-ketua/:id
/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const useCase = resolveDeleteRKKetuaUseCase();
    const result = await useCase.execute({ id });

    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal menghapus RK Ketua');
    }

    await invalidatePlanningViews();

    return NextResponse.json({ success: true });
  });
}
