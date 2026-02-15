/**
 * API Route: IKI Anggota
 *
 * Handles CRUD operations for IKI Anggota (Indikator Kinerja Individu Anggota).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaIKIAnggotaRepository } from '@/infrastructure/database/repositories/PrismaIKIAnggotaRepository';
import { CreateIKIAnggotaUseCase } from '@/core/use-cases/iki-anggota/CreateIKIAnggota';
import { ListIKIAnggotaUseCase } from '@/core/use-cases/iki-anggota/ListIKIAnggota';
import { CreateIKIAnggotaSchema } from '@/shared/validations/iki-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession, canAccessRKAnggota } from '@/shared/utils/check-authorization';

// GET /api/v1/iki-anggota - List all IKI Anggota
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const rkAnggotaId = searchParams.get('rkAnggotaId') || undefined;

    // Authorization: Check access to the RK Anggota if specified
    if (rkAnggotaId) {
      const { canAccess } = await canAccessRKAnggota(prisma, pegawaiId, rkAnggotaId);
      if (!canAccess) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const repository = new PrismaIKIAnggotaRepository(prisma);
    const useCase = new ListIKIAnggotaUseCase(repository);
    const result = await useCase.execute({
      filters: { rkAnggotaId },
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: result.data.map((item) => item.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('Error fetching IKI Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/iki-anggota - Create new IKI Anggota
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateIKIAnggotaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    // Authorization: Check access to the parent RK Anggota
    const { rkAnggotaId } = validation.data;
    const { canAccess } = await canAccessRKAnggota(prisma, pegawaiId, rkAnggotaId);
    if (!canAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaIKIAnggotaRepository(prisma);
    const useCase = new CreateIKIAnggotaUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.ikiAnggota?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating IKI Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
