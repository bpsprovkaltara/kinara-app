/**
 * Modul: profil bootstrap mobile; selalu membaca data Pegawai terbaru dari
 * database via use case GetAuthProfile (plan 009).
 */

import { NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { resolveGetAuthProfileUseCase } from '@/application/composition/auth';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** GET profil session terbaru tanpa password atau token. */
export async function GET() {
  // Envelope {success,error} + header no-store adalah KONTRAK MOBILE dan
  // kontrak snapshot plan 009 — berbeda dari envelope error V2 {error,code},
  // jadi respons manual dipertahankan di dalam wrapper; hanya kegagalan tak
  // terduga yang dipetakan mapErrorToHttp.
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    const user = unwrap(await resolveGetAuthProfileUseCase().execute(session.user.id));
    if (!user?.pegawai) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    return NextResponse.json({ success: true, data: { ...user, pegawai: user.pegawai } }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
