/**
 * Modul: API: /api/v1/integrations/kipapp/raw-payloads/[id]/reprocess
 * Tanggung jawab: Route handler REST; auth + reprocess raw payload KIPAPP.
 * Raw yang tidak ada menghasilkan 404 (NotFoundError). Raw yang sedang
 * diproses menghasilkan 409. Hasil pipa ERROR pada raw yang ada tetap 400.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { resolveKipappImportService } from '@/application/composition/kipapp';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

type Params = { params: Promise<{ id: string }> };

/** POST — Memproses ulang raw payload KIPAPP. */
export async function POST(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isKepalaOrUmum(session)) throw new AuthorizationError('Forbidden');

    const { id } = await params;
    const result = await resolveKipappImportService().reprocess(id);

    // statusCode kondisional dipertahankan: bagian dari kontrak pipeline (200 sukses, 400 error pipeline).
    const statusCode = result.status === 'ERROR' ? 400 : 200;
    return NextResponse.json({ success: result.status !== 'ERROR', data: result }, { status: statusCode });
  });
}
