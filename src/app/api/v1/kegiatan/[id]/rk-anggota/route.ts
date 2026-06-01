/**
 * Modul: API: /api/v1/kegiatan/[id]/rk-anggota
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { auth } from '@/infrastructure/auth/auth';

type Params = { params: Promise<{ id: string }> };

/** Legacy path: returns RK Anggota for the kegiatan\'s proyek (join table removed). */
export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: kegiatanId } = await params;

    const kegiatan = await prisma.kegiatan.findFirst({
      where: { id: kegiatanId, deletedAt: null },
      select: { proyekId: true },
    });
    if (!kegiatan) {
      return NextResponse.json({ error: 'Kegiatan not found' }, { status: 404 });
    }

    const rkAnggotaList = await prisma.rKAnggota.findMany({
      where: { proyekId: kegiatan.proyekId, deletedAt: null },
      include: {
        anggota: {
          where: { deletedAt: null },
          include: {
            pegawai: { select: { id: true, namaLengkap: true, nip: true } },
          },
        },
      },
      orderBy: { code: 'asc' },
    });

    const data = rkAnggotaList.map((rka) => ({
      id: rka.id,
      kegiatanId,
      rkAnggotaId: rka.id,
      rkAnggota: rka,
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error listing kegiatan rk-anggota:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** Assign is a no-op: RK Anggota belong to proyek, not kegiatan join. */
export async function POST(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: kegiatanId } = await params;

    const kegiatan = await prisma.kegiatan.findFirst({
      where: { id: kegiatanId, deletedAt: null },
      select: { proyekId: true },
    });
    if (!kegiatan) {
      return NextResponse.json({ error: 'Kegiatan not found' }, { status: 404 });
    }

    const rkAnggotaList = await prisma.rKAnggota.findMany({
      where: { proyekId: kegiatan.proyekId, deletedAt: null },
      include: {
        anggota: {
          where: { deletedAt: null },
          include: {
            pegawai: { select: { id: true, namaLengkap: true, nip: true } },
          },
        },
      },
    });

    const data = rkAnggotaList.map((rka) => ({
      id: rka.id,
      kegiatanId,
      rkAnggotaId: rka.id,
      rkAnggota: rka,
    }));

    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    console.error('Error assigning rk-anggota to kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
