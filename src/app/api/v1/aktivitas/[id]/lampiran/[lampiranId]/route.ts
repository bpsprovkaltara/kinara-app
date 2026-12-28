/**
 * Modul: API: /api/v1/aktivitas/[id]/lampiran/[lampiranId]
 * Tanggung jawab: Route handler REST; auth + policy + use case hapus bukti dukung.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveDeleteAktivitasLampiranUseCase } from '@/application/composition/aktivitas-lampiran';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import {
  evaluateAktivitasAccessPolicy,
  evaluateAktivitasQuickStatusAccess,
} from '@/application/policies/access-aktivitas-policy';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ok } from '@/interface-adapters/http/api-response';

/** DELETE — Menghapus bukti dukung; `fileLeftBehind` true bila berkasnya gagal ikut terhapus. */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; lampiranId: string }> },
) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const { id, lampiranId } = await params;
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.allowed) throw new AuthorizationError('Forbidden');
    const anggota = await evaluateAktivitasQuickStatusAccess(prisma, pegawaiId, id);

    const result = unwrap(
      await resolveDeleteAktivitasLampiranUseCase().execute(id, lampiranId, { pegawaiId, isAnggota: anggota.allowed }),
    );
    await invalidatePlanningViews();

    return ok(result);
  });
}
