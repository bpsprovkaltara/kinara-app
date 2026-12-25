/**
 * Modul: API: /api/v1/google-drive
 * Tanggung jawab: Status koneksi Google Drive pegawai (GET) dan pemutusan koneksi (DELETE).
 */

import { NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { noContent, ok } from '@/interface-adapters/http/api-response';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { resolveGoogleDriveConnectionService } from '@/application/composition/google-drive';

/** GET — Status fitur dan koneksi Drive milik pegawai yang login. */
export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const service = resolveGoogleDriveConnectionService();
    if (!service) return ok({ enabled: false, connection: null });
    return ok({ enabled: true, connection: await service.status(pegawaiId) });
  });
}

/** DELETE — Memutus koneksi: token dicabut di Google lalu dihapus dari Kinara. */
export async function DELETE() {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const service = resolveGoogleDriveConnectionService();
    if (!service) throw new NotFoundError('Integrasi Google Drive belum diaktifkan');
    if (!(await service.disconnect(pegawaiId))) throw new NotFoundError('Google Drive belum terhubung');
    return noContent();
  });
}
