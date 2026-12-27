/**
 * Modul: API: /api/v1/bahan/tags
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { z } from 'zod';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { getUnitKerjaIdFromSession } from '@/application/policies/unit-scope-policy';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { ValidationError } from '@/application/errors/ValidationError';
import { isSuperAdmin } from '@/application/policies/role-policy';

const tagQuerySchema = z.object({
  unitKerjaId: z.string().uuid(),
  search: z.string().trim().max(100).optional(),
});

/** GET — Daftar tag pada bahan yang terlihat di unit aktor. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const query = tagQuerySchema.safeParse({
      unitKerjaId: request.nextUrl.searchParams.get('unitKerjaId'),
      search: request.nextUrl.searchParams.get('search') ?? undefined,
    });
    if (!query.success) {
      throw new ValidationError('Filter tag tidak valid', query.error.errors);
    }

    const { unitKerjaId, search } = query.data;
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId || (!isSuperAdmin(session) && unitKerjaId !== getUnitKerjaIdFromSession(session))) {
      throw new AuthorizationError('Tidak berwenang melihat tag untuk unit kerja ini');
    }

    const tags = await resolveBahanRepository().listDistinctTags(unitKerjaId, pegawaiId, search);

    return ok(tags);
  });
}
