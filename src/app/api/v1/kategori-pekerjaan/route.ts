/**
 * Modul: API: /api/v1/kategori-pekerjaan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { resolveListKategoriPekerjaanUseCase } from '@/application/composition/kategori-pekerjaan';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const sp = request.nextUrl.searchParams;
    const search = sp.get('search') || undefined;
    const isActive = sp.get('isActive') === 'false' ? false : true;

    const useCase = resolveListKategoriPekerjaanUseCase();
    const result = unwrap(await useCase.execute({ search, isActive }));

    return ok(result.data.map((k) => k.toJSON()));
  });
}
