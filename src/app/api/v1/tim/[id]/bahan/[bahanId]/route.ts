/**
 * Modul: API: /api/v1/tim/[id]/bahan/[bahanId]
 * Tanggung jawab: Route handler REST; auth + otorisasi keanggotaan tim.
 *   - DELETE: lepaskan bahan dari tim (semua anggota aktif diizinkan).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateTimBahanAccessPolicy } from '@/application/policies/access-tim-bahan-policy';

type Params = { params: Promise<{ id: string; bahanId: string }> };

/** DELETE — Lepaskan bahan dari tim. */
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: timId, bahanId } = await params;
    const decision = await evaluateTimBahanAccessPolicy(prisma, pegawaiId, timId);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    await resolveBahanRepository().detachFromTim(timId, bahanId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Detach tim bahan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
