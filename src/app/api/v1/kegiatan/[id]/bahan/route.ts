/**
 * Modul: API: /api/v1/kegiatan/[id]/bahan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { AttachBahanSchema } from '@/shared/validations/bahan.validation';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { evaluateKegiatanAccessPolicy, getKegiatanProyekId } from '@/application/policies/access-kegiatan-policy';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';

type Params = { params: Promise<{ id: string }> };

/** GET — Daftar bahan terlampir pada kegiatan (anggota tim proyek saja). */
export async function GET(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: kegiatanId } = await params;
    const proyekId = await getKegiatanProyekId(prisma, kegiatanId);
    if (!proyekId) throw new NotFoundError('Kegiatan not found');

    const decision = await evaluateKegiatanAccessPolicy(prisma, pegawaiId, proyekId);
    if (!decision.allowed) throw new AuthorizationError(decision.reason || 'Forbidden');

    const data = await resolveBahanRepository().listByKegiatan(kegiatanId);
    return ok(data, { total: data.length });
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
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

    const link = await resolveBahanRepository().attachToKegiatan(kegiatanId, {
      ...v.data,
      addedById: session.user?.id,
    });
    return created(link);
  });
}
