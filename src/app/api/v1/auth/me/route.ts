/** Modul: profil bootstrap mobile; selalu membaca data Pegawai terbaru dari database. */

import { NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';

/** GET profil session terbaru tanpa password atau token. */
export async function GET() {
  const user = (await auth())?.user;
  if (!user?.id || !user.pegawai) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json({ success: true, data: { ...user, image: user.image ?? null } }, { headers: { 'Cache-Control': 'no-store' } });
}
