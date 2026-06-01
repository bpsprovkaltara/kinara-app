/**
 * API Route: Check Ketua Tim Status
 *
 * Checks if the current user is a Ketua Tim in any team.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { auth } from '@/infrastructure/auth/auth';

// GET /api/v1/anggota-tim/check-ketua - Check if user is Ketua Tim
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = session.user?.pegawai?.id;
    if (!pegawaiId) {
      return NextResponse.json({ isKetuaTim: false });
    }

    // Check if pegawai is Ketua in any active team
    const ketuaMembership = await prisma.anggotaTim.findFirst({
      where: {
        pegawaiId,
        isKetua: true,
        deletedAt: null,
        tim: {
          deletedAt: null,
          isActive: true,
        },
      },
      select: {
        id: true,
      },
    });

    return NextResponse.json({ isKetuaTim: !!ketuaMembership });
  } catch (error) {
    console.error('Error checking Ketua Tim status:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
