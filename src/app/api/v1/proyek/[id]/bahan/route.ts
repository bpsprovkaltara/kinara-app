/**
 * Modul: API: /api/v1/proyek/[id]/bahan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { AttachBahanSchema } from '@/shared/validations/bahan.validation';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { evaluateProyekEditAccessPolicy } from '@/application/policies/access-proyek-policy';
import { evaluateKegiatanAccessPolicy } from '@/application/policies/access-kegiatan-policy';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

type Params = { params: Promise<{ id: string }> };

/** GET — Daftar bahan terlampir pada proyek (anggota tim pemilik proyek, read-only). */
export async function GET(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: proyekId } = await params;
    // Matriks akses: baca proyek untuk seluruh anggota tim (read-only), tulis
    // (POST) tetap ketua-only via evaluateProyekEditAccessPolicy.
    // evaluateKegiatanAccessPolicy adalah cek membership tim berbasis proyekId
    // yang member-inclusive — dipakai ulang di sini untuk semantik baca.
    const decision = await evaluateKegiatanAccessPolicy(prisma, pegawaiId, proyekId);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const data = await resolveBahanRepository().listByProyek(proyekId);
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

    const { id: proyekId } = await params;
    const decision = await evaluateProyekEditAccessPolicy(prisma, pegawaiId, proyekId);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const v = AttachBahanSchema.safeParse(await request.json());
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    const link = await resolveBahanRepository().attachToProyek(proyekId, {
      ...v.data,
      addedById: session.user?.id,
    });
    return created(link);
  });
}
