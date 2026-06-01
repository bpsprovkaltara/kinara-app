/**
 * Modul: API: /api/v1/rk-anggota/[id]/anggota/[pegawaiId]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAnggotaRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaAnggotaRKAnggotaRepository';
import { RemoveAnggotaRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/RemoveAnggotaRKAnggota';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateRKAnggotaAccessPolicy } from '@/application/policies/access-rk-anggota-policy';

type Params = { params: Promise<{ id: string; pegawaiId: string }> };

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const sessionPegawaiId = getPegawaiIdFromSession(session);
    if (!sessionPegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id, pegawaiId } = await params;
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, sessionPegawaiId, id);
    if (!decision.allowed || !decision.context?.isKetua) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const repo = new PrismaAnggotaRKAnggotaRepository(prisma);
    const useCase = new RemoveAnggotaRKAnggotaUseCase(repo);
    const result = await useCase.execute({ rkAnggotaId: id, pegawaiId });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error removing anggota RK Anggota:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
