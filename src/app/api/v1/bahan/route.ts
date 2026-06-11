/**
 * Modul: API: /api/v1/bahan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 *   - GET meneruskan scope dan viewerPegawaiId agar bahan PERSONAL hanya terlihat oleh pembuatnya.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { BahanListQuerySchema, CreateBahanSchema } from '@/shared/validations/bahan.validation';
import { resolveCreateBahanUseCase, resolveListBahanUseCase } from '@/application/composition/bahan';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { buildPaginationMeta } from '@/shared/utils/pagination';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const sp = request.nextUrl.searchParams;
    const query = BahanListQuerySchema.safeParse({
      unitKerjaId: sp.get('unitKerjaId') || undefined,
      tag: sp.get('tag') || undefined,
      search: sp.get('search') || undefined,
      page: sp.get('page') || undefined,
      limit: sp.get('limit') || undefined,
      scope: sp.get('scope') || undefined,
    });
    if (!query.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: query.error.errors },
        { status: 400 },
      );
    }

    // Teruskan pegawaiId viewer agar bahan PERSONAL hanya terlihat oleh pembuatnya.
    const viewerPegawaiId = getPegawaiIdFromSession(session) ?? undefined;

    const useCase = resolveListBahanUseCase();
    const result = await useCase.execute({ ...query.data, viewerPegawaiId });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({
      success: true,
      data: result.data.map((b) => b.toJSON()),
      total: result.total,
      pagination: buildPaginationMeta({
        page: query.data.page,
        limit: query.data.limit,
        total: result.total,
      }),
    });
  } catch (error) {
    console.error('List bahan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const v = CreateBahanSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const useCase = resolveCreateBahanUseCase();
    const result = await useCase.execute({ ...v.data, createdById: session.user?.id });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({ success: true, data: result.bahan?.toJSON() }, { status: 201 });
  } catch (error) {
    console.error('Create bahan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
