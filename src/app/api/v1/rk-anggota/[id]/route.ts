/**
 * API Route: RK Anggota [id]
 *
 * Handles GET, PATCH, DELETE for a specific RK Anggota.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaRKAnggotaRepository';
import { UpdateRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/UpdateRKAnggota';
import { DeleteRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/DeleteRKAnggota';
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
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    const repository = new PrismaRKAnggotaRepository(prisma);
    const rkAnggota = await repository.findByIdInScope(id, buildRKAnggotaListScope(session));

    if (!rkAnggota) {
      return NextResponse.json({ error: 'RK Anggota not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: rkAnggota.toJSON() });
  } catch (error) {
    console.error('Error fetching RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/rk-anggota/:id
/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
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
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const validation = UpdateRKAnggotaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const updateData = { ...validation.data };

    const isKetua = decision.context?.isKetua;
    const isOwner = decision.context?.isOwner;
    const requestedStatus = updateData.status;

    if (requestedStatus === 'DISETUJUI') {
      if (!isKetua) {
        return NextResponse.json(
          { error: 'Hanya Ketua Tim yang dapat menyetujui rencana kinerja' },
          { status: 403 }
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
      return NextResponse.json({ error: 'RK Anggota not found' }, { status: 404 });
    }

    const repository = new PrismaRKAnggotaRepository(prisma);
    const useCase = new UpdateRKAnggotaUseCase(repository);
    const result = await useCase.execute({ id, data: updateData });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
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

    return NextResponse.json({ success: true, data: result.rkAnggota?.toJSON() });
  } catch (error) {
    console.error('Error updating RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/rk-anggota/:id
/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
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
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaRKAnggotaRepository(prisma);
    const useCase = new DeleteRKAnggotaUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await invalidatePlanningViews();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
