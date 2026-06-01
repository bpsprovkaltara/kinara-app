/**
 * API Route: RK Ketua [id]
 *
 * Handles GET, PATCH, DELETE for a specific RK Ketua.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaRKKetuaRepository } from '@/infrastructure/database/repositories/PrismaRKKetuaRepository';
import { UpdateRKKetuaUseCase } from '@/core/use-cases/rk-ketua/UpdateRKKetua';
import { DeleteRKKetuaUseCase } from '@/core/use-cases/rk-ketua/DeleteRKKetua';
import { UpdateRKKetuaSchema } from '@/shared/validations/rk-ketua.validation';
import { auth } from '@/infrastructure/auth/auth';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildRKKetuaListScope } from '@/shared/utils/api-list-scope';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/rk-ketua/:id
/** GET — Detail satu resource. */
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const repository = new PrismaRKKetuaRepository(prisma);
    const rkKetua = await repository.findByIdInScope(id, buildRKKetuaListScope(session));

    if (!rkKetua) {
      return NextResponse.json({ error: 'RK Ketua not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: rkKetua.toJSON() });
  } catch (error) {
    console.error('Error fetching RK Ketua:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/rk-ketua/:id
/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const pegawaiId = (session.user as any)?.pegawai?.id;
    const isAdmin = (session.user as any)?.pegawai?.role === 'ADMIN_HR' || (session.user as any)?.pegawai?.role === 'PPK';

    const body = await request.json();
    const validation = UpdateRKKetuaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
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
      return NextResponse.json({ error: 'RK Ketua not found' }, { status: 404 });
    }

    const isOwner = rkKetua.tim.anggota.length > 0;
    
    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const updateData = { ...validation.data };
    const requestedStatus = updateData.status;

    if (requestedStatus === 'DISETUJUI') {
      if (!isAdmin) {
        return NextResponse.json(
          { error: 'Hanya Admin yang dapat menyetujui rencana kinerja ketua' },
          { status: 403 }
        );
      }
    } else if (isOwner && !isAdmin) {
      updateData.status = 'DIAJUKAN';
    }

    const repository = new PrismaRKKetuaRepository(prisma);
    const useCase = new UpdateRKKetuaUseCase(repository);
    const result = await useCase.execute({ id, data: updateData });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    if (updateData.status && updateData.status !== rkKetua.status) {
      const { createNotification } = await import('@/application/services/notification-service');
      if (updateData.status === 'DIAJUKAN') {
        const admins = await prisma.pegawai.findMany({
          where: { role: { in: ['PPK', 'ADMIN_HR', 'ATASAN'] }, deletedAt: null },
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

    return NextResponse.json({ success: true, data: result.rkKetua?.toJSON() });
  } catch (error) {
    console.error('Error updating RK Ketua:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/rk-ketua/:id
/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const repository = new PrismaRKKetuaRepository(prisma);
    const useCase = new DeleteRKKetuaUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await invalidatePlanningViews();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting RK Ketua:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
