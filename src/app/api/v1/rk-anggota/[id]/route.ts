/**
 * API Route: RK Anggota [id]
 *
 * Handles GET, PATCH, DELETE for a specific RK Anggota.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaRKAnggotaRepository';
import { GetRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/GetRKAnggota';
import { UpdateRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/UpdateRKAnggota';
import { DeleteRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/DeleteRKAnggota';
import { UpdateRKAnggotaSchema } from '@/shared/validations/rk-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateRKAnggotaAccessPolicy } from '@/application/policies/access-rk-anggota-policy';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/rk-anggota/:id
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Authorization: Check access to this RK Anggota
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaRKAnggotaRepository(prisma);
    const useCase = new GetRKAnggotaUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.rkAnggota?.toJSON() });
  } catch (error) {
    console.error('Error fetching RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/rk-anggota/:id
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Authorization: Check access to this RK Anggota
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const validation = UpdateRKAnggotaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const updateData = { ...validation.data };

    const isKetua = decision.context?.isKetua;
    const isOwner = decision.context?.isOwner;
    const requestedStatus = updateData.status;

    if (requestedStatus === 'DISETUJUI') {
      if (!isKetua) {
        return NextResponse.json(
          { error: 'Hanya Ketua Tim yang dapat menyetujui rencana kinerja' },
          { status: 403 }
        );
      }
    } else if (isOwner && !isKetua) {
      updateData.status = 'DIAJUKAN';
    }

    const repository = new PrismaRKAnggotaRepository(prisma);
    const useCase = new UpdateRKAnggotaUseCase(repository);
    const result = await useCase.execute({ id, data: updateData });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: result.rkAnggota?.toJSON() });
  } catch (error) {
    console.error('Error updating RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/rk-anggota/:id
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Authorization: Check access to this RK Anggota
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaRKAnggotaRepository(prisma);
    const useCase = new DeleteRKAnggotaUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
