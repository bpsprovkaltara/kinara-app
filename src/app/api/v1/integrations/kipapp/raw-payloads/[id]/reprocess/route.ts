/**
 * Modul: API: /api/v1/integrations/kipapp/raw-payloads/[id]/reprocess
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { reprocessKipappRawPayload } from '@/application/services/kipapp/kipapp-import-service';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';

type Params = { params: Promise<{ id: string }> };

function hasAdminRole(session: { user?: { pegawai?: { role?: string } } }): boolean {
  const role = session.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR';
}

/** POST — Membuat resource. */
export async function POST(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasAdminRole(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { id } = await params;
    const result = await reprocessKipappRawPayload(prisma, id, session.user?.id);
    const statusCode = result.status === 'ERROR' ? 400 : 200;
    await invalidatePlanningViews();
    return NextResponse.json({ success: result.status !== 'ERROR', data: result }, { status: statusCode });
  } catch (error) {
    console.error('KIPAPP reprocess error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
