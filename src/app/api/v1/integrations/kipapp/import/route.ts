/**
 * Modul: API: /api/v1/integrations/kipapp/import
 * Tanggung jawab: Route handler REST; auth + validasi envelope + service impor KIPAPP.
 * Hanya PPK/ADMIN_HR. Entri divalidasi per entri oleh pipeline sehingga hasil bisa PARTIAL;
 * invalidasi cache dilakukan service setelah write commit.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { kipappImportSchema } from '@/shared/validations/kipapp.validation';
import { resolveKipappImportService } from '@/application/composition/kipapp';
import { isAdminOrHR } from '@/application/policies/role-policy';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** POST — Mengimpor payload KIPAPP. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminOrHR(session)) {
      throw new AuthorizationError('Forbidden');
    }

    // Body bukan JSON diperlakukan sama dengan envelope invalid (400), bukan 500.
    const body: unknown = await request.json().catch(() => null);
    const parsed = kipappImportSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError('Validation failed', parsed.error.errors);
    }

    const result = await resolveKipappImportService().importPayload({
      ...parsed.data,
      createdById: session.user?.id,
    });

    // Shape dipertahankan: success bisa false bila pipeline mengembalikan status ERROR.
    return NextResponse.json({ success: result.status !== 'ERROR', data: result }, { status: 201 });
  });
}
