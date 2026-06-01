/**
 * Modul: API: /api/v1/proyek/[id]/bahan/[bahanId]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateProyekEditAccessPolicy } from '@/application/policies/access-proyek-policy';

type Params = { params: Promise<{ id: string; bahanId: string }> };

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: proyekId, bahanId } = await params;
    const decision = await evaluateProyekEditAccessPolicy(prisma, pegawaiId, proyekId);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    await resolveBahanRepository().detachFromProyek(proyekId, bahanId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Detach proyek bahan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
