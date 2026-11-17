/**
 * GET /api/v1/sync/tim/keanggotaan/changes
 * Auth: Authorization Bearer kunci Sync API (bukan cookie/JWT login).
 * Issue #56: konsumen menarik hanya perubahan sejak cursor terakhirnya.
 */
import { NextRequest, NextResponse } from 'next/server';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { authenticateSyncApiRequest } from '@/infrastructure/auth/sync-api-auth';
import { resolveTimMembershipChanges } from '@/application/composition/sync-api';
import { SyncTimChangesQuerySchema } from '@/shared/validations/sync-api.validation';

export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const authz = await authenticateSyncApiRequest(request);
    if (!authz.ok) {
      return NextResponse.json(
        { error: authz.status === 403 ? 'Forbidden' : 'Unauthorized', code: authz.status === 403 ? 'AUTHORIZATION_ERROR' : 'UNAUTHORIZED' },
        { status: authz.status },
      );
    }
    const parsed = SyncTimChangesQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) throw new ValidationError('Query changes tidak valid', parsed.error.flatten());
    const data = await resolveTimMembershipChanges()(parsed.data);
    return ok(data);
  });
}
