/**
 * Modul: API: /api/v1/aktivitas/[id]/approve-proposal
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveApproveAktivitasProposalUseCase } from '@/application/composition/aktivitas-lampiran';
import { notifyPegawaiById } from '@/shared/utils/create-notification';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';

/** POST — Membuat resource. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.context?.isKetua) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const siklusId = body.siklusId as string | undefined;

    const useCase = resolveApproveAktivitasProposalUseCase();
    const result = unwrap(await useCase.execute(id, pegawaiId, siklusId));

    const aktivitas = await prisma.aktivitas.findUnique({
      where: { id },
      select: { rkAnggota: { select: { anggota: { select: { pegawaiId: true } } } } },
    });
    const ownerIds = aktivitas?.rkAnggota.anggota.map((a) => a.pegawaiId) ?? [];
    for (const ownerId of ownerIds) {
      await notifyPegawaiById(prisma, ownerId, {
        title: 'Usulan disetujui',
        message: 'Usulan tugas Anda telah disetujui ketua tim.',
        link: '/task',
      });
    }

    await invalidatePlanningViews();

    return NextResponse.json({ success: true, data: result.aktivitas?.toJSON() });
  } catch (error) {
    console.error('Approve proposal error:', error);
    return mapErrorToHttp(error);
  }
}
