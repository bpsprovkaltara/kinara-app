/**
 * Modul: API: /api/v1/integrations/kipapp/raw-payloads/[id]/reprocess
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { reprocessKipappRawPayload } from '@/application/services/kipapp/kipapp-import-service';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { isAdminOrHR } from '@/application/policies/role-policy';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

type Params = { params: Promise<{ id: string }> };

/** POST — Membuat resource. */
export async function POST(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isAdminOrHR(session)) throw new AuthorizationError('Forbidden');

    const { id } = await params;
    const result = await reprocessKipappRawPayload(prisma, id, session.user?.id);

    // statusCode kondisional dipertahankan: bagian dari kontrak pipeline (200 sukses, 400 error pipeline).
    // Shape success bisa false bila status ERROR — dipertahankan identik dengan versi lama.
    const statusCode = result.status === 'ERROR' ? 400 : 200;
    await invalidatePlanningViews();
    return NextResponse.json({ success: result.status !== 'ERROR', data: result }, { status: statusCode });
  });
}
