/**
 * Modul: API: /api/v1/integrations/kipapp/import
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { kipappImportSchema } from '@/shared/validations/kipapp.validation';
import { importKipappPayload } from '@/application/services/kipapp/kipapp-import-service';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { isAdminOrHR } from '@/application/policies/role-policy';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminOrHR(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const body = await request.json();
    const parsed = kipappImportSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError('Validation failed', parsed.error.errors);
    }

    const result = await importKipappPayload(prisma, {
      scope: parsed.data.scope,
      source: parsed.data.source,
      payload: parsed.data.payload,
      externalKey: parsed.data.externalKey,
      createdById: session.user?.id,
    });

    await invalidatePlanningViews();

    // Shape dipertahankan: success bisa false bila pipeline mengembalikan status ERROR.
    return NextResponse.json({ success: result.status !== 'ERROR', data: result }, { status: 201 });
  });
}
