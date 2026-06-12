/**
 * Modul: API: /api/v1/aktivitas/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveAktivitasRepository,
  resolveUpdateAktivitasUseCase,
  resolveDeleteAktivitasUseCase,
} from '@/application/composition/aktivitas';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { updateAktivitasSchema } from '@/shared/validations/aktivitas.validation';
import { auth } from '@/infrastructure/auth/auth';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildAktivitasListScope } from '@/shared/utils/api-list-scope';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource. */
export async function GET(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const repo = resolveAktivitasRepository();
    const aktivitas = await repo.findByIdInScope(id, buildAktivitasListScope(session));
    if (!aktivitas) throw new NotFoundError('Aktivitas tidak ditemukan');
    return ok(aktivitas.toJSON());
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const pegawaiId = (session.user as any)?.pegawai?.id;

    const { evaluateAktivitasAccessPolicy } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const body = await request.json();
    const v = updateAktivitasSchema.safeParse(body);
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }
    if (Object.keys(v.data).length === 0) {
      throw new ValidationError('Minimal satu field harus dikirim untuk mengubah aktivitas');
    }
    const useCase = resolveUpdateAktivitasUseCase();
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
    if (!result.success) throw new ValidationError(result.error ?? 'Gagal memperbarui aktivitas');
    await invalidatePlanningViews();
    return ok(result.aktivitas?.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const pegawaiId = (session.user as any)?.pegawai?.id;

    const { evaluateAktivitasAccessPolicy } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const useCase = resolveDeleteAktivitasUseCase();
    const result = await useCase.execute({ id });
    if (!result.success) throw new ValidationError(result.error ?? 'Gagal menghapus aktivitas');
    await invalidatePlanningViews();
    return NextResponse.json({ success: true });
  });
}
