/**
 * GET /api/v1/sync/tim/keanggotaan/snapshot
 * Auth: Authorization Bearer kunci Sync API (bukan cookie/JWT login).
 */
import { NextRequest, NextResponse } from 'next/server';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { authenticateSyncApiRequest } from '@/infrastructure/auth/sync-api-auth';
import { resolveTimMembershipSnapshot } from '@/application/composition/sync-api';
import { SyncTimSnapshotQuerySchema } from '@/shared/validations/sync-api.validation';

export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const authz = await authenticateSyncApiRequest(request);
    if (!authz.ok) {
      return NextResponse.json(
        { error: authz.status === 403 ? 'Forbidden' : 'Unauthorized', code: authz.status === 403 ? 'AUTHORIZATION_ERROR' : 'UNAUTHORIZED' },
        { status: authz.status },
      );
    }
    const parsed = SyncTimSnapshotQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) throw new ValidationError('Query snapshot tidak valid', parsed.error.flatten());
    const data = await resolveTimMembershipSnapshot()(parsed.data);
    return ok(data);
  });
}
