/**
 * Modul: API: /api/v1/wilayah
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { CreateWilayahSchema, WilayahListQuerySchema } from '@/shared/validations/wilayah.validation';
import { hasAdminRole } from '@/shared/utils/has-admin-role';
import {
  resolveCreateWilayahUseCase,
  resolveListWilayahUseCase,
} from '@/application/composition/wilayah';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const sp = request.nextUrl.searchParams;
    const query = WilayahListQuerySchema.safeParse({
      jenis: sp.get('jenis') || undefined,
      parentId: sp.get('parentId') || undefined,
      search: sp.get('search') || undefined,
      page: sp.get('page') || undefined,
      limit: sp.get('limit') || undefined,
    });
    if (!query.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: query.error.errors },
        { status: 400 },
      );
    }

    const result = await resolveListWilayahUseCase().execute(query.data);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({
      success: true,
      data: result.data.map((w) => w.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('Wilayah list error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasAdminRole(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const v = CreateWilayahSchema.safeParse(await request.json());
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const result = await resolveCreateWilayahUseCase().execute(v.data);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({ success: true, data: result.wilayah?.toJSON() }, { status: 201 });
  } catch (error) {
    console.error('Create wilayah error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
