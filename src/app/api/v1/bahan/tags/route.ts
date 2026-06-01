/**
 * Modul: API: /api/v1/bahan/tags
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { resolveBahanRepository } from '@/application/composition/bahan';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const unitKerjaId = request.nextUrl.searchParams.get('unitKerjaId');
    if (!unitKerjaId) {
      return NextResponse.json({ error: 'unitKerjaId wajib diisi' }, { status: 400 });
    }

    const search = request.nextUrl.searchParams.get('search') || undefined;
    const tags = await resolveBahanRepository().listDistinctTags(unitKerjaId, search);

    return NextResponse.json({ success: true, data: tags });
  } catch (error) {
    console.error('List bahan tags error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
