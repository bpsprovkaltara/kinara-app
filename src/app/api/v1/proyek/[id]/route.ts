/**
 * Modul: API: /api/v1/proyek/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveProyekRepository,
  resolveUpdateProyekUseCase,
  resolveDeleteProyekUseCase,
  resolveGetProyekUseCase,
} from '@/application/composition/proyek';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, noContent } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { UpdateProyekSchema } from '@/shared/validations/proyek.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { evaluateProyekEditAccessPolicy } from '@/application/policies/access-proyek-policy';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { requirePegawaiId } from '@/interface-adapters/http/session';
import type { AuthSession } from '@/interface-adapters/http/session';

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource (read-model kaya dengan relasi dalam). */
export async function GET(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;

    // Scope domain fail-closed: session tanpa pegawai → tidak menemukan apa pun
    const pegawai = session.user?.pegawai;
    const scope = {
      pegawaiId: pegawai?.id ?? '__no_pegawai__',
      role: pegawai?.role ?? '',
      unitKerjaId: pegawai?.unitKerja?.id ?? null,
    };

    const repository = resolveProyekRepository();
    const view = await repository.findDetailByIdInScope(id, scope);
    if (!view) throw new NotFoundError('Proyek not found');

    // Shape JSON identik dengan endpoint sebelumnya: {...data, pic}
    // ProyekDetailView sudah menyertakan field `pic` dan semua relasi dalam.
    return ok(view);
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = requirePegawaiId(session);

    const { id } = await params;
    const body = await request.json();
    const validation = UpdateProyekSchema.safeParse(body);
    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const decision = await evaluateProyekEditAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    // Ambil status sebelumnya via use case agar tidak perlu raw prisma di route
    const prevResult = unwrap(await resolveGetProyekUseCase().execute({ id }));
    const previousStatus = prevResult.proyek.status;

    const useCase = resolveUpdateProyekUseCase();
    const result = unwrap(await useCase.execute({ id, data: validation.data }));

    // Notifikasi perubahan status — best-effort
    if (validation.data.status && validation.data.status !== previousStatus) {
      const { notifyProyekStatusChanged } = await import('@/application/services/notification-service');
      await notifyProyekStatusChanged({
        proyekId: id,
        newStatus: validation.data.status,
        previousStatus,
        proyekName: prevResult.proyek.name,
        proyekCode: prevResult.proyek.code,
      });
    }

    await invalidatePlanningViews();

    return ok(result.proyek?.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = requirePegawaiId(session);

    const { id } = await params;

    const decision = await evaluateProyekEditAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const useCase = resolveDeleteProyekUseCase();
    unwrap(await useCase.execute({ id }));

    await invalidatePlanningViews();

    return noContent();
  });
}
