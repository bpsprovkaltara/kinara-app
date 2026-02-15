/**
 * API Route: Unit Kerja
 *
 * Lightweight list endpoint for unit kerja (used by dropdowns).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { auth } from '@/infrastructure/auth/auth';

// GET /api/v1/unit-kerja - List unit kerja by organizationId
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const organizationId = request.nextUrl.searchParams.get('organizationId');

    const where: Record<string, unknown> = { deletedAt: null };
    if (organizationId) {
      where.organizationId = organizationId;
    }

    const unitKerjaList = await prisma.unitKerja.findMany({
      where,
      select: {
        id: true,
        code: true,
        name: true,
        level: true,
      },
      orderBy: { code: 'asc' },
    });

    return NextResponse.json({
      success: true,
      data: unitKerjaList,
    });
  } catch (error) {
    console.error('Error fetching unit kerja:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
