/**
 * Modul: API: /api/v1/kotak-masuk
 * Tanggung jawab: Status fitur dan koneksi Kotak Masuk pegawai (GET), menghubungkan
 *   kotak surat kantor lewat IMAP (POST), dan memutus koneksi (DELETE).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { noContent, ok } from '@/interface-adapters/http/api-response';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import { resolveMailInboxService } from '@/application/composition/mail-inbox';
import { getMailInboxConfig } from '@/shared/config/mail-inbox';
import { ConnectKotakMasukSchema } from '@/shared/validations/kotak-masuk.validation';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

function noStore(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', NO_STORE['Cache-Control']);
  return response;
}

/** GET — Status fitur, alamat domain yang diizinkan, dan koneksi milik pegawai yang login. */
export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const config = getMailInboxConfig();
    const service = resolveMailInboxService();
    if (!config || !service) return noStore(ok({ enabled: false, allowedDomain: null, webmailUrl: null, connection: null }));
    return noStore(
      ok({
        enabled: true,
        allowedDomain: config.allowedDomain,
        webmailUrl: config.webmailUrl,
        connection: await service.status(pegawaiId),
      }),
    );
  });
}

/** POST — Menghubungkan kotak surat: login diverifikasi ke server IMAP, lalu kata sandi disimpan terenkripsi. */
export async function POST(request: NextRequest) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const service = resolveMailInboxService();
    if (!service) throw new NotFoundError('Kotak Masuk belum diaktifkan');
    const body = await request.json().catch(() => null);
    const parsed = ConnectKotakMasukSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError('Validation failed', parsed.error.errors);
    return noStore(ok(await service.connect(pegawaiId, parsed.data)));
  });
}

/** DELETE — Memutus koneksi: kata sandi terenkripsi dihapus dari Kinara. */
export async function DELETE() {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const service = resolveMailInboxService();
    if (!service) throw new NotFoundError('Kotak Masuk belum diaktifkan');
    if (!(await service.disconnect(pegawaiId))) throw new NotFoundError('Kotak surat belum terhubung');
    return noContent();
  });
}
