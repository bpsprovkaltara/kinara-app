/**
 * Modul: API: /api/v1/jabatan/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { UpdateJabatanSchema } from '@/shared/validations/jabatan.validation';
import { isAdminOrHR } from '@/application/policies/role-policy';
import {
  resolveGetJabatanUseCase,
  resolveUpdateJabatanUseCase,
  resolveDeleteJabatanUseCase,
} from '@/application/composition/jabatan';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource. */
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const result = unwrap(await resolveGetJabatanUseCase().execute(id));
    return NextResponse.json({ success: true, data: result.jabatan?.toJSON() });
  } catch (error) {
    console.error('Get jabatan error:', error);
    return mapErrorToHttp(error);
  }
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isAdminOrHR(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { id } = await params;
    const v = UpdateJabatanSchema.safeParse(await request.json());
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }
    const result = unwrap(await resolveUpdateJabatanUseCase().execute(id, v.data));
    return NextResponse.json({ success: true, data: result.jabatan?.toJSON() });
  } catch (error) {
    console.error('Update jabatan error:', error);
    return mapErrorToHttp(error);
  }
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isAdminOrHR(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { id } = await params;
    const result = unwrap(await resolveDeleteJabatanUseCase().execute(id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete jabatan error:', error);
    return mapErrorToHttp(error);
  }
}
