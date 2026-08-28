/**
 * Modul: API: /api/v1/kegiatan/[id]/rk-anggota
 * Tanggung jawab: Route handler REST; auth + otorisasi keanggotaan tim proyek.
 *   - GET/POST hanya untuk anggota aktif tim pemilik proyek kegiatan (atau admin).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveKegiatanRepository } from '@/application/composition/kegiatan';
import { evaluateKegiatanAccessPolicy, getKegiatanProyekId } from '@/application/policies/access-kegiatan-policy';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

type Params = { params: Promise<{ id: string }> };

/** Legacy path: returns RK Anggota for the kegiatan's proyek (join table removed). */
export async function GET(_request: NextRequest, { params }: Params) {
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

    const data = await resolveKegiatanRepository().listRKAnggotaJoinByKegiatan(kegiatanId);
    if (data === null) throw new NotFoundError('Kegiatan not found');
    return ok(data);
  });
}

/** Assign is a no-op: RK Anggota belong to proyek, not kegiatan join. */
export async function POST(_request: NextRequest, { params }: Params) {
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

    const data = await resolveKegiatanRepository().listRKAnggotaJoinByKegiatan(kegiatanId);
    if (data === null) throw new NotFoundError('Kegiatan not found');
    return ok(data);
  });
}
