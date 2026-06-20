/**
 * Modul: API: /api/v1/bahan/tags
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const unitKerjaId = request.nextUrl.searchParams.get('unitKerjaId');
    if (!unitKerjaId) {
      throw new ValidationError('unitKerjaId wajib diisi');
    }

    const search = request.nextUrl.searchParams.get('search') || undefined;
    const tags = await resolveBahanRepository().listDistinctTags(unitKerjaId, search);

    return ok(tags);
  });
}
