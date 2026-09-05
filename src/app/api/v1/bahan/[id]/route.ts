/**
 * Modul: API: /api/v1/bahan/[id]
 * Tanggung jawab: Route handler REST; auth + otorisasi objek + use case.
 *   - GET/PATCH/DELETE dilindungi policy objek: admin, creator, atau
 *     (scope UNIT) anggota aktif tim ter-link yang boleh mengakses.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { UpdateBahanSchema } from '@/shared/validations/bahan.validation';
import {
  resolveGetBahanUseCase,
  resolveUpdateBahanUseCase,
  resolveDeleteBahanUseCase,
} from '@/application/composition/bahan';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, noContent } from '@/interface-adapters/http/api-response';
import { getPegawaiIdFromSession, type AuthSession } from '@/interface-adapters/http/session';
import { evaluateBahanAccessPolicy } from '@/application/policies/access-bahan-policy';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';

type Params = { params: Promise<{ id: string }> };

/**
 * Otorisasi akses objek bahan per request.
 * Mengembalikan respons 401 bila session tidak membawa Pegawai; melempar
 * NotFoundError (404) bila bahan tidak ada/ter-soft-delete, selain itu
 * AuthorizationError (403). Null berarti diizinkan.
 */
async function rejectUnlessBahanAllowed(
  session: AuthSession,
  bahanId: string,
): Promise<NextResponse | null> {
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  const decision = await evaluateBahanAccessPolicy(
    prisma,
    pegawaiId,
    session.user?.id ?? '',
    bahanId,
  );
  if (!decision.allowed) {
    throw decision.reason === 'Bahan not found'
      ? new NotFoundError('Bahan not found')
      : new AuthorizationError(decision.reason || 'Forbidden');
  }
  return null;
}

/** GET — Detail satu resource. */
export async function GET(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = (await auth()) as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const rejected = await rejectUnlessBahanAllowed(session, id);
    if (rejected) return rejected;
    const result = unwrap(await resolveGetBahanUseCase().execute(id));
    return ok(result.bahan?.toJSON());
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = (await auth()) as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const rejected = await rejectUnlessBahanAllowed(session, id);
    if (rejected) return rejected;
    const v = UpdateBahanSchema.safeParse(await request.json());
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.issues);
    }
    const result = unwrap(await resolveUpdateBahanUseCase().execute(id, v.data));
    return ok(result.bahan?.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = (await auth()) as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const rejected = await rejectUnlessBahanAllowed(session, id);
    if (rejected) return rejected;
    unwrap(await resolveDeleteBahanUseCase().execute(id));
    return noContent();
  });
}
