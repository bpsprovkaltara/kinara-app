/**
 * Modul: API: /api/v1/integrations/whatsapp/failures
 * Tanggung jawab: Daftar WhatsApp yang gagal terkirim. Khusus Super Admin (ADR 0014).
 */

import { NextRequest, NextResponse } from 'next/server';
import { isWhatsappConfigured, resolveListFailedWhatsappMessagesUseCase } from '@/application/composition/whatsapp-message';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { isSuperAdmin } from '@/application/policies/role-policy';
import { auth } from '@/infrastructure/auth/auth';
import { ok } from '@/interface-adapters/http/api-response';
import type { AuthSession } from '@/interface-adapters/http/session';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { buildPaginationMeta, normalizePagination } from '@/shared/utils/pagination';

/** GET — Daftar kegagalan, terbaru dulu. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isSuperAdmin(session)) throw new AuthorizationError('Forbidden');

    const pagination = normalizePagination(request.nextUrl.searchParams);
    const { rows, total } = unwrap(await resolveListFailedWhatsappMessagesUseCase().execute(pagination));
    return ok(
      { configured: isWhatsappConfigured(), items: rows },
      { total, pagination: buildPaginationMeta({ ...pagination, total }) },
    );
  });
}
