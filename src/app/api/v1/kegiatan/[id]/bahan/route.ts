/**
 * Modul: API: /api/v1/kegiatan/[id]/bahan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { loadVisibleBahan } from '@/interface-adapters/http/load-visible-bahan';
import { AttachBahanSchema } from '@/shared/validations/bahan.validation';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { evaluateKegiatanAccessPolicy, getKegiatanProyekId } from '@/application/policies/access-kegiatan-policy';
import { requireReadableKegiatan } from '@/interface-adapters/http/require-readable-kegiatan';
import { getPegawaiIdFromSession, type AuthSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';

type Params = { params: Promise<{ id: string }> };

/** GET — Daftar/filter resource. */
export async function GET(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: kegiatanId } = await params;
    const viewer = await requireReadableKegiatan(session, kegiatanId);
    const data = await resolveBahanRepository().listByKegiatan(kegiatanId, viewer);
    return ok(data, { total: data.length });
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: kegiatanId } = await params;
    const proyekId = await getKegiatanProyekId(prisma, kegiatanId);
    if (!proyekId) throw new NotFoundError('Kegiatan not found');

    const decision = await evaluateKegiatanAccessPolicy(prisma, pegawaiId, proyekId);
    if (!decision.allowed) throw new AuthorizationError(decision.reason || 'Forbidden');

    const v = AttachBahanSchema.safeParse(await request.json());
    if (!v.success) throw new ValidationError('Validation failed', v.error.errors);

    await loadVisibleBahan(v.data.bahanId, pegawaiId);
    const link = await resolveBahanRepository().attachToKegiatan(kegiatanId, {
      ...v.data,
      addedById: session.user?.id,
    });
    return created(link);
  });
}
