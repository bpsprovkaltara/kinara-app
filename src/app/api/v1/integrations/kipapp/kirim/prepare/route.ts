/**
 * Modul: API POST /api/v1/integrations/kipapp/kirim/prepare
 * Tanggung jawab: Memvalidasi kepemilikan & kelayakan aktivitas serta menyusun
 * rencana segmen pelaksanaan lintas triwulan (create / update / skip).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { ok } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { resolveKipappKirimService } from '@/application/composition/kipapp';
import { kipappKirimPrepareSchema } from '@/shared/validations/kipapp-kirim.validation';

export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError('Payload JSON tidak valid');
    }

    const parsed = kipappKirimPrepareSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError('Validasi prepare kirim KIPAPP gagal', parsed.error.errors);
    }

    const service = resolveKipappKirimService();
    const result = unwrap(
      await service.prepare({
        aktivitasId: parsed.data.aktivitasId,
        pegawaiId,
      }),
    );

    return ok(result);
  });
}
