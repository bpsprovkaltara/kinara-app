/**
 * Modul: API GET /api/v1/pegawai/[id]/skp
 * Tanggung jawab: Kepala dan Bagian Umum membaca SKP satu pegawai, termasuk RK Tambahan (spec #223).
 * Hanya membaca: SKP cuma bisa ditulis pemiliknya lewat Sinkron SKP.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { ok } from '@/interface-adapters/http/api-response';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { resolveSinkronSkpService } from '@/application/composition/kipapp';
import { skpSayaQuerySchema } from '@/shared/validations/kipapp-skp.validation';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isKepalaOrUmum(session)) {
      throw new AuthorizationError('SKP pegawai hanya bisa dilihat pemiliknya, Kepala, dan Bagian Umum.');
    }

    const parsed = skpSayaQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) throw new ValidationError('Tahun SKP tidak valid', parsed.error.errors);

    const { id } = await params;
    return ok(unwrap(await resolveSinkronSkpService().list({ pegawaiId: id, ...parsed.data })));
  });
}
