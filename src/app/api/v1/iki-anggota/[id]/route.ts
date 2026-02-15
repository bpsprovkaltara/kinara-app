/**
 * API Route: IKI Anggota [id]
 *
 * Handles GET, PATCH, DELETE for a specific IKI Anggota.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaIKIAnggotaRepository } from '@/infrastructure/database/repositories/PrismaIKIAnggotaRepository';
import { GetIKIAnggotaUseCase } from '@/core/use-cases/iki-anggota/GetIKIAnggota';
import { UpdateIKIAnggotaUseCase } from '@/core/use-cases/iki-anggota/UpdateIKIAnggota';
import { DeleteIKIAnggotaUseCase } from '@/core/use-cases/iki-anggota/DeleteIKIAnggota';
import { UpdateIKIAnggotaSchema } from '@/shared/validations/iki-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession, canAccessIKIAnggota } from '@/shared/utils/check-authorization';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/iki-anggota/:id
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

    // Authorization: Check access to this IKI Anggota
    const { canAccess } = await canAccessIKIAnggota(prisma, pegawaiId, id);
    if (!canAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaIKIAnggotaRepository(prisma);
    const useCase = new GetIKIAnggotaUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.ikiAnggota?.toJSON() });
  } catch (error) {
    console.error('Error fetching IKI Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/iki-anggota/:id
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

    // Authorization: Check access to this IKI Anggota
    const { canAccess } = await canAccessIKIAnggota(prisma, pegawaiId, id);
    if (!canAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const validation = UpdateIKIAnggotaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaIKIAnggotaRepository(prisma);
    const useCase = new UpdateIKIAnggotaUseCase(repository);
    const result = await useCase.execute({ id, data: validation.data });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: result.ikiAnggota?.toJSON() });
  } catch (error) {
    console.error('Error updating IKI Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/iki-anggota/:id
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

    // Authorization: Check access to this IKI Anggota
    const { canAccess } = await canAccessIKIAnggota(prisma, pegawaiId, id);
    if (!canAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaIKIAnggotaRepository(prisma);
    const useCase = new DeleteIKIAnggotaUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting IKI Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
