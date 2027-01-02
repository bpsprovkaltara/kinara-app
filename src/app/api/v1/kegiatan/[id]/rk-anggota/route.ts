/**
 * Modul: API: /api/v1/kegiatan/[id]/rk-anggota
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireReadableKegiatan } from '@/interface-adapters/http/require-readable-kegiatan';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { resolveKegiatanRepository } from '@/application/composition/kegiatan';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { NotFoundError } from '@/application/errors/NotFoundError';

type Params = { params: Promise<{ id: string }> };

/** Legacy path: returns RK Anggota for the kegiatan's proyek (join table removed). */
export async function GET(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: kegiatanId } = await params;
    await requireReadableKegiatan(session, kegiatanId);
    const data = await resolveKegiatanRepository().listRKAnggotaJoinByKegiatan(kegiatanId);
    if (data === null) throw new NotFoundError('Kegiatan not found');
    return ok(data);
  });
}

/** Assign is a no-op: RK Anggota belong to proyek, not kegiatan join. */
export async function POST(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: kegiatanId } = await params;
    await requireReadableKegiatan(session, kegiatanId);
    const data = await resolveKegiatanRepository().listRKAnggotaJoinByKegiatan(kegiatanId);
    if (data === null) throw new NotFoundError('Kegiatan not found');
    return ok(data);
  });
}
