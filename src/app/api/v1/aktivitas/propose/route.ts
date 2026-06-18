/**
 * Modul: API: /api/v1/aktivitas/propose
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { proposeAktivitasSchema } from '@/shared/validations/aktivitas-lampiran.validation';
import { resolveProposeAktivitasUseCase } from '@/application/composition/aktivitas-lampiran';
import { prisma } from '@/infrastructure/database/prisma/client';
import { evaluateCreateAktivitasAccess } from '@/application/policies/access-aktivitas-policy';
import { notifyTimKetua } from '@/shared/utils/create-notification';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { getTimIdFromRKAnggota } from '@/application/policies/team-membership';

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const body = await request.json();
    const v = proposeAktivitasSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const decision = await evaluateCreateAktivitasAccess(prisma, pegawaiId, v.data.rkAnggotaId);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const useCase = resolveProposeAktivitasUseCase();
    const result = unwrap(await useCase.execute({
      rkAnggotaId: v.data.rkAnggotaId,
      kegiatanId: v.data.kegiatanId,
      siklusId: v.data.siklusId,
      kategoriPekerjaanId: v.data.kategoriPekerjaanId,
      name: v.data.name,
      description: v.data.description,
      dueDate: v.data.dueDate ? new Date(v.data.dueDate) : undefined,
      tipePeriode: v.data.tipePeriode,
      jumlahTarget: v.data.jumlahTarget,
      satuanTarget: v.data.satuanTarget,
    }));

    const timId = await getTimIdFromRKAnggota(prisma, v.data.rkAnggotaId);
    if (timId) {
      await notifyTimKetua(prisma, timId, {
        title: 'Usulan tugas baru',
        message: `Ada usulan tugas: ${v.data.name}`,
        link: '/task',
      });
    }

    return NextResponse.json({ success: true, data: result.aktivitas?.toJSON() }, { status: 201 });
  } catch (error) {
    console.error('Propose aktivitas error:', error);
    return mapErrorToHttp(error);
  }
}
