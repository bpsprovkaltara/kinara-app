/**
 * Modul: API: /api/v1/jabatan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { CreateJabatanSchema, JabatanListQuerySchema } from '@/shared/validations/jabatan.validation';
import { isAdminOrHR } from '@/application/policies/role-policy';
import {
  resolveCreateJabatanUseCase,
  resolveListJabatanUseCase,
} from '@/application/composition/jabatan';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const sp = request.nextUrl.searchParams;
    const query = JabatanListQuerySchema.safeParse({
      search: sp.get('search') || undefined,
      jenisJabatan: sp.get('jenisJabatan') || undefined,
      isActive: sp.get('isActive') || undefined,
      page: sp.get('page') || undefined,
      limit: sp.get('limit') || undefined,
    });
    if (!query.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: query.error.errors },
        { status: 400 },
      );
    }

    const result = unwrap(await resolveListJabatanUseCase().execute(query.data));

    return NextResponse.json({
      success: true,
      data: result.data.map((j) => j.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('Jabatan list error:', error);
    return mapErrorToHttp(error);
  }
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isAdminOrHR(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const v = CreateJabatanSchema.safeParse(await request.json());
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const result = unwrap(await resolveCreateJabatanUseCase().execute(v.data));

    return NextResponse.json({ success: true, data: result.jabatan?.toJSON() }, { status: 201 });
  } catch (error) {
    console.error('Create jabatan error:', error);
    return mapErrorToHttp(error);
  }
}
