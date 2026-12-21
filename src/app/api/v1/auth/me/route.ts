/** Modul: profil bootstrap mobile; selalu membaca data Pegawai terbaru dari database. */

import { NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';

/** GET profil session terbaru tanpa password atau token. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const user = await prisma.user.findFirst({
    where: { id: session.user.id, deletedAt: null, isActive: true, pegawai: { deletedAt: null, status: 'AKTIF' } },
    select: { id: true, email: true, name: true, image: true, pegawai: { select: { id: true, nip: true, nipBps: true, kipappPegawaiId: true, namaLengkap: true, jabatan: true, role: true, unitKerja: { select: { id: true, code: true, name: true } } } } },
  });
  if (!user?.pegawai) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json({ success: true, data: { ...user, pegawai: user.pegawai } }, { headers: { 'Cache-Control': 'no-store' } });
}
