import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { evaluateAktivitasQuickStatusAccess } from '@/application/policies/access-aktivitas-policy';
import { resolveUpdateAktivitasQuickStatusUseCase } from '@/application/composition/aktivitas';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import { ok } from '@/interface-adapters/http/api-response';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import {
  AktivitasIdSchema,
  updateAktivitasQuickStatusSchema,
} from '@/shared/validations/aktivitas.validation';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const parsedParams = AktivitasIdSchema.safeParse(await params);
    if (!parsedParams.success) {
      throw new ValidationError('Invalid aktivitas ID', parsedParams.error.errors);
    }

    const parsedBody = updateAktivitasQuickStatusSchema.safeParse(await request.json());
    if (!parsedBody.success) {
      throw new ValidationError('Validation failed', parsedBody.error.errors);
    }

    const access = await evaluateAktivitasQuickStatusAccess(
      prisma,
      pegawaiId,
      parsedParams.data.id,
    );
    if (!access.allowed) {
      if (access.reason === 'Aktivitas not found') throw new NotFoundError(access.reason);
      throw new AuthorizationError('Forbidden');
    }

    const result = unwrap(
      await resolveUpdateAktivitasQuickStatusUseCase().execute({
        id: parsedParams.data.id,
        status: parsedBody.data.status,
      }),
    );
    await invalidatePlanningViews();

    return ok(result.data);
  });
}
