/**
 * Modul: API: /api/v1/aktivitas/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { UpdateAktivitasUseCase } from '@/core/use-cases/aktivitas/UpdateAktivitas';
import { DeleteAktivitasUseCase } from '@/core/use-cases/aktivitas/DeleteAktivitas';
import { updateAktivitasSchema } from '@/shared/validations/aktivitas.validation';
import { auth } from '@/infrastructure/auth/auth';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildAktivitasListScope } from '@/shared/utils/api-list-scope';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource. */
export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const repo = new PrismaAktivitasRepository(prisma);
    const aktivitas = await repo.findByIdInScope(id, buildAktivitasListScope(session));
    if (!aktivitas) return NextResponse.json({ error: 'Aktivitas tidak ditemukan' }, { status: 404 });
    return NextResponse.json({ success: true, data: aktivitas.toJSON() });
  } catch (error) {
    console.error('Error getting aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const pegawaiId = (session.user as any)?.pegawai?.id;

    const { evaluateAktivitasAccessPolicy } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const v = updateAktivitasSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: v.error.errors },
        { status: 400 },
      );
    }
    if (Object.keys(v.data).length === 0) {
      return NextResponse.json(
        { error: 'Minimal satu field harus dikirim untuk mengubah aktivitas' },
        { status: 400 },
      );
    }
    const repo = new PrismaAktivitasRepository(prisma);
    const useCase = new UpdateAktivitasUseCase(repo);
    const { startDate, dueDate, completedAt, ...rest } = v.data;
    const result = await useCase.execute({
      id,
      data: {
        ...rest,
        startDate: startDate === null ? null : startDate ? new Date(startDate) : undefined,
        dueDate: dueDate === null ? null : dueDate ? new Date(dueDate) : undefined,
        completedAt: completedAt === null ? null : completedAt ? new Date(completedAt) : undefined,
      },
    });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    await invalidatePlanningViews();
    return NextResponse.json({ success: true, data: result.aktivitas?.toJSON() });
  } catch (error) {
    console.error('Error updating aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const pegawaiId = (session.user as any)?.pegawai?.id;

    const { evaluateAktivitasAccessPolicy } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const repo = new PrismaAktivitasRepository(prisma);
    const useCase = new DeleteAktivitasUseCase(repo);
    const result = await useCase.execute({ id });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    await invalidatePlanningViews();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
