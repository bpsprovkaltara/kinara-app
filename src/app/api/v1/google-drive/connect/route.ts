/**
 * Modul: API: /api/v1/google-drive/connect
 * Tanggung jawab: Memulai OAuth Google Drive (drive.file) untuk pegawai yang login.
 *   State dan PKCE verifier disimpan di cookie httpOnly terenkripsi yang hanya dikirim ke /api/v1/google-drive.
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
  OAUTH_STATE_TTL_SECONDS,
} from '@/application/services/google-drive-connection-service';

/** GET — Redirect ke layar persetujuan Google. */
export async function GET(request: NextRequest) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const service = resolveGoogleDriveConnectionService();
    if (!service) throw new NotFoundError('Integrasi Google Drive belum diaktifkan');
    const { authorizationUrl, stateCookie } = service.startConnect(
      pegawaiId,
      request.nextUrl.searchParams.get('returnTo'),
    );
    const response = NextResponse.redirect(authorizationUrl);
    response.cookies.set(OAUTH_STATE_COOKIE, stateCookie, {
      httpOnly: true,
      // lax: cookie harus ikut pada redirect GET top-level dari Google kembali ke callback.
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: OAUTH_STATE_COOKIE_PATH,
      maxAge: OAUTH_STATE_TTL_SECONDS,
    });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  });
}
