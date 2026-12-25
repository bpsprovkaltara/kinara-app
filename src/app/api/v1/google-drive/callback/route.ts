/**
 * Modul: API: /api/v1/google-drive/callback
 * Tanggung jawab: Menerima redirect OAuth Google, memverifikasi state, menyimpan koneksi,
 *   lalu mengarahkan pegawai kembali ke halaman asal dengan `?drive=<hasil>`.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { resolveGoogleDriveConnectionService } from '@/application/composition/google-drive';
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_COOKIE_PATH,
} from '@/application/services/google-drive-connection-service';
import { getGoogleDriveConfig } from '@/shared/config/google-drive';

/** GET — Selesaikan koneksi Google Drive. */
export async function GET(request: NextRequest) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const service = resolveGoogleDriveConnectionService();
    const config = getGoogleDriveConfig();
    if (!service || !config) throw new NotFoundError('Integrasi Google Drive belum diaktifkan');
    const params = request.nextUrl.searchParams;
    const { redirectTo } = await service.completeConnect({
      pegawaiId,
      stateCookie: request.cookies.get(OAUTH_STATE_COOKIE)?.value,
      state: params.get('state'),
      code: params.get('code'),
      error: params.get('error'),
    });
    // Asal redirect diambil dari redirect URI terdaftar, bukan header Host yang bisa dipalsukan proxy.
    const response = NextResponse.redirect(new URL(redirectTo, new URL(config.redirectUri).origin));
    response.cookies.set(OAUTH_STATE_COOKIE, '', { path: OAUTH_STATE_COOKIE_PATH, maxAge: 0 });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  });
}
