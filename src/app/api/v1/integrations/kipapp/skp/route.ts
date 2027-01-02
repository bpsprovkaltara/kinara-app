/**
 * Modul: API GET/POST /api/v1/integrations/kipapp/skp
 * Tanggung jawab: Membaca dan menyinkronkan SKP milik pegawai yang sedang login (spec #223).
 * Pemilik selalu diambil dari sesi, tidak pernah dari payload.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { requirePegawaiId } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { ok } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { resolveKipappKirimService, resolveSinkronSkpService } from '@/application/composition/kipapp';
import { sinkronSkpSchema, skpSayaQuerySchema } from '@/shared/validations/kipapp-skp.validation';

export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = skpSayaQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) throw new ValidationError('Tahun SKP tidak valid', parsed.error.errors);

    const pegawaiId = requirePegawaiId(session);
    return ok(unwrap(await resolveSinkronSkpService().list({ pegawaiId, ...parsed.data })), {
      // Dipakai web sebelum menulis RK Tambahan atau IKI ke KIPAPP.
      kirimDibuka: await resolveKipappKirimService().isOpenFor(pegawaiId),
    });
  });
}

export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError('Payload JSON tidak valid');
    }
    const parsed = sinkronSkpSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError('Isi SKP dari KIPAPP tidak valid', parsed.error.errors);

    return ok(
      unwrap(await resolveSinkronSkpService().sync({ ...parsed.data, pegawaiId: requirePegawaiId(session) })),
    );
  });
}
