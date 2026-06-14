/**
 * Modul: API: /api/v1/kegiatan/[id]/rk-anggota/[rkAnggotaId]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { resolveUnassignRKAnggotaUseCase } from '@/application/composition/kegiatan';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';

type Params = { params: Promise<{ id: string; rkAnggotaId: string }> };

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id, rkAnggotaId } = await params;
    const useCase = resolveUnassignRKAnggotaUseCase();
    const result = unwrap(await useCase.execute({ kegiatanId: id, rkAnggotaId }));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error unassigning rk-anggota:', error);
    return mapErrorToHttp(error);
  }
}
