/**
 * Modul: API: /api/v1/aktivitas/[id]/approve-proposal
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 * Tidak ada raw prisma.<model>.<query> di sini — pengiriman notifikasi
 * menggunakan data anggota yang sudah dibawa oleh entity hasil use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveApproveAktivitasProposalUseCase } from '@/application/composition/aktivitas-lampiran';
import { notifyPegawaiById } from '@/shared/utils/create-notification';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';
import { ApproveAktivitasProposalSchema } from '@/shared/validations/aktivitas.validation';
import { ok } from '@/interface-adapters/http/api-response';

/** POST — Menyetujui usulan aktivitas BOTTOM_UP dari anggota. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });
    const { id } = await params;
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.context?.isKetua) throw new AuthorizationError('Forbidden');

    const body = await request.json().catch(() => ({}));
    const parsed = ApproveAktivitasProposalSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError('Validation failed', parsed.error.errors);
    const siklusId = parsed.data.siklusId;

    const useCase = resolveApproveAktivitasProposalUseCase();
    const result = unwrap(await useCase.execute(id, pegawaiId, siklusId));

    // Kirim notifikasi ke setiap anggota RK Anggota yang memiliki aktivitas ini.
    // Data anggota sudah dibawa oleh entity hasil use case (repo include rkAnggota.anggota),
    // sehingga tidak perlu raw prisma.aktivitas.findUnique tambahan.
    const ownerIds = result.aktivitas?.rkAnggota?.anggota?.map((a) => a.pegawaiId) ?? [];
    for (const ownerId of ownerIds) {
      await notifyPegawaiById(prisma, ownerId, {
        title: 'Usulan disetujui',
        message: 'Usulan tugas Anda telah disetujui ketua tim.',
        link: '/task',
      });
    }

    await invalidatePlanningViews();

    return ok(result.aktivitas?.toJSON());
  });
}
