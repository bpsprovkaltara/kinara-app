/**
 * Modul: API: /api/v1/integrations/kipapp/batches
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';

function hasAdminRole(session: { user?: { pegawai?: { role?: string } } }): boolean {
  const role = session.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR';
}

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasAdminRole(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const sp = request.nextUrl.searchParams;
    const scope = sp.get('scope') || undefined;
    const status = sp.get('status') || undefined;
    const limit = Math.min(parseInt(sp.get('limit') || '20', 10), 100);

    const batches = await prisma.kipappImportBatch.findMany({
      where: { ...(scope ? { scope } : {}), ...(status ? { status } : {}) },
      orderBy: { startedAt: 'desc' },
      take: limit,
      include: { _count: { select: { payloads: true } } },
    });

    return NextResponse.json({ success: true, data: batches, total: batches.length });
  } catch (error) {
    console.error('KIPAPP batches error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
