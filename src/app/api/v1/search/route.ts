import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { auth } from '@/infrastructure/auth/auth';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q') || '';

    if (query.trim().length < 2) {
      return NextResponse.json({ success: true, data: { proyek: [], rkAnggota: [], rkKetua: [], tim: [], pegawai: [], aktivitas: [] } });
    }

    const q = query.trim();

    // Query databases concurrently
    const [proyek, rkAnggota, rkKetua, tim, pegawai, aktivitas] = await Promise.all([
      prisma.proyek.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
          deletedAt: null,
        },
        take: 5,
        select: { id: true, name: true, code: true },
      }),
      prisma.rKAnggota.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
          deletedAt: null,
        },
        take: 5,
        select: { id: true, name: true, code: true },
      }),
      prisma.rKKetua.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
          deletedAt: null,
        },
        take: 5,
        select: { id: true, name: true, code: true },
      }),
      prisma.tim.findMany({
        where: {
          name: { contains: q, mode: 'insensitive' },
          deletedAt: null,
        },
        take: 5,
        select: { id: true, name: true },
      }),
      prisma.pegawai.findMany({
        where: {
          OR: [
            { namaLengkap: { contains: q, mode: 'insensitive' } },
            { nip: { contains: q, mode: 'insensitive' } },
          ],
          deletedAt: null,
        },
        take: 5,
        select: { id: true, namaLengkap: true, nip: true, jabatan: true },
      }),
      prisma.aktivitas.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
          deletedAt: null,
        },
        take: 5,
        select: { id: true, name: true, code: true, status: true },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        proyek,
        rkAnggota,
        rkKetua,
        tim,
        pegawai,
        aktivitas,
      },
    });
  } catch (error) {
    console.error('Error performing global search:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
