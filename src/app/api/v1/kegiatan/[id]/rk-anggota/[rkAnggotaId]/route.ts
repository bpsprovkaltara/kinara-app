/**
 * Modul: API: /api/v1/kegiatan/[id]/rk-anggota/[rkAnggotaId]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { resolveUnassignRKAnggotaUseCase } from '@/application/composition/kegiatan';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { noContent } from '@/interface-adapters/http/api-response';

type Params = { params: Promise<{ id: string; rkAnggotaId: string }> };

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  return withErrorMapping(async () => {
    const { id, rkAnggotaId } = await params;
    const useCase = resolveUnassignRKAnggotaUseCase();
    unwrap(await useCase.execute({ kegiatanId: id, rkAnggotaId }));
    return noContent();
  });
}
