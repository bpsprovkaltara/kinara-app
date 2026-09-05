/**
 * Modul: API: /api/v1/integrations/kipapp/batches
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { isAdminOrHR } from '@/application/policies/role-policy';
import { listKipappImportBatches } from '@/application/composition/policies';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ok } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isAdminOrHR(session)) throw new AuthorizationError('Forbidden');

    const sp = request.nextUrl.searchParams;
    const scope = sp.get('scope') || undefined;
    const status = sp.get('status') || undefined;
    const limit = Math.min(parseInt(sp.get('limit') || '20', 10), 100);

    const batches = await listKipappImportBatches({ scope, status, limit });

    return ok(batches, { total: batches.length });
  });
}
