/**
 * Modul: API: /api/v1/bahan/[id]
 * Tanggung jawab: Route handler REST; auth + policy bahan + validasi Zod + use case.
 *   - Bahan PERSONAL milik orang lain diperlakukan seperti tidak ada (404) di
 *     semua method, sama dengan filter daftar bahan.
 *   - PATCH/DELETE bahan UNIT: pembuat, Kepala/Bagian Umum, atau ketua tim aktif di
 *     unit kerja bahan; selain itu 403 (lihat access-bahan-policy).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { invalidateSearch } from '@/infrastructure/cache/api-cache-invalidation';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { UpdateBahanSchema } from '@/shared/validations/bahan.validation';
import {
  resolveGetBahanUseCase,
  resolveUpdateBahanUseCase,
  resolveDeleteBahanUseCase,
} from '@/application/composition/bahan';
import { canEditBahan, canSeeBahan } from '@/application/policies/access-bahan-policy';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, noContent } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';

type Params = { params: Promise<{ id: string }> };

/** Muat bahan yang boleh dilihat aktor; tidak ada atau PERSONAL milik orang lain → 404. */
async function loadVisibleBahan(id: string, pegawaiId: string | null) {
  const { bahan } = unwrap(await resolveGetBahanUseCase().execute(id));
  if (!canSeeBahan(pegawaiId, bahan)) throw new NotFoundError('Bahan not found');
  return bahan;
}

/** Muat bahan lalu pastikan aktor boleh mengubah/menghapusnya. */
async function loadEditableBahan(id: string, pegawaiId: string | null) {
  const bahan = await loadVisibleBahan(id, pegawaiId);
  if (!(await canEditBahan(prisma, pegawaiId, bahan))) {
    throw new AuthorizationError('Hanya pembuat, Kepala/Bagian Umum, atau ketua tim di unit ini yang dapat mengubah bahan');
  }
  return bahan;
}

/** GET — Detail satu resource. */
export async function GET(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const bahan = await loadVisibleBahan(id, getPegawaiIdFromSession(session));
    return ok(bahan.toJSON());
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const v = UpdateBahanSchema.safeParse(await request.json());
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }
    await loadEditableBahan(id, getPegawaiIdFromSession(session));
    const result = unwrap(await resolveUpdateBahanUseCase().execute(id, v.data));
    await invalidateSearch();
    return ok(result.bahan?.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    await loadEditableBahan(id, getPegawaiIdFromSession(session));
    unwrap(await resolveDeleteBahanUseCase().execute(id));
    await invalidateSearch();
    return noContent();
  });
}
