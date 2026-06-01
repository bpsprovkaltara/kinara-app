/**
 * Modul: API: /api/v1/rk-anggota/[id]/anggota
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAnggotaRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaAnggotaRKAnggotaRepository';
import { AddAnggotaRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/AddAnggotaRKAnggota';
import { AddAnggotaRKAnggotaSchema } from '@/shared/validations/rk-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateRKAnggotaAccessPolicy } from '@/application/policies/access-rk-anggota-policy';

type Params = { params: Promise<{ id: string }> };

/** GET — Daftar/filter resource. */
export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const repo = new PrismaAnggotaRKAnggotaRepository(prisma);
    const anggota = await repo.list(id);
    return NextResponse.json({ success: true, data: anggota.map((a) => a.toJSON()) });
  } catch (error) {
    console.error('Error listing anggota RK Anggota:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed || !decision.context?.isKetua) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const validation = AddAnggotaRKAnggotaSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 },
      );
    }

    const repo = new PrismaAnggotaRKAnggotaRepository(prisma);
    const useCase = new AddAnggotaRKAnggotaUseCase(repo);
    const result = await useCase.execute({
      rkAnggotaId: id,
      pegawaiIds: validation.data.pegawaiIds,
    });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json(
      { success: true, data: result.anggota?.map((a) => a.toJSON()) },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error adding anggota RK Anggota:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
