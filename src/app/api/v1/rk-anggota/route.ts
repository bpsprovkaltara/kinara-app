/**
 * API Route: RK Anggota
 *
 * Handles CRUD operations for RK Anggota (Rencana Kerja Anggota).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaRKAnggotaRepository';
import { CreateRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/CreateRKAnggota';
import { ListRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/ListRKAnggota';
import { CreateRKAnggotaSchema } from '@/shared/validations/rk-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession, canAccessRKAnggota } from '@/shared/utils/check-authorization';

// GET /api/v1/rk-anggota - List all RK Anggota
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const currentPegawaiId = getPegawaiIdFromSession(session);
    if (!currentPegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const proyekId = searchParams.get('proyekId') || undefined;
    const pegawaiId = searchParams.get('pegawaiId') || undefined;
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    // Authorization: Check access to the Proyek if proyekId is provided
    if (proyekId) {
      const proyek = await prisma.proyek.findUnique({
        where: { id: proyekId },
        select: {
          rkKetua: {
            select: {
              timId: true,
              tim: {
                select: {
                  anggota: {
                    where: {
                      pegawaiId: currentPegawaiId,
                      deletedAt: null,
                    },
                  },
                },
              },
            },
          },
        },
      });

      // User must be member of the team
      if (!proyek || (proyek.rkKetua?.tim?.anggota?.length ?? 0) === 0) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const repository = new PrismaRKAnggotaRepository(prisma);
    const useCase = new ListRKAnggotaUseCase(repository);

    const role = (session.user as any)?.pegawai?.role || "PEGAWAI";
    const isManager = ['PPK', 'ADMIN_HR', 'ATASAN'].includes(role);
    
    let effectivePegawaiId = pegawaiId;
    
    if (!isManager) {
      effectivePegawaiId = currentPegawaiId;
    }

    const result = await useCase.execute({
      filters: { proyekId, pegawaiId: effectivePegawaiId, page, limit },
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
    console.error('Error fetching RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/rk-anggota - Create new RK Anggota
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const currentPegawaiId = getPegawaiIdFromSession(session);
    if (!currentPegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateRKAnggotaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    // Authorization: Check access to the parent Proyek
    const { proyekId, pegawaiId } = validation.data;
    const proyek = await prisma.proyek.findUnique({
      where: { id: proyekId },
      select: {
        rkKetua: {
          select: {
            timId: true,
            tim: {
              select: {
                anggota: {
                  where: {
                    pegawaiId: currentPegawaiId,
                    deletedAt: null,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!proyek) {
      return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
    }

    const teamMembership = proyek.rkKetua?.tim?.anggota?.[0];
    const isKetua = teamMembership?.isKetua ?? false;
    const isOwner = pegawaiId === currentPegawaiId;

    // User must be Ketua Tim OR creating for themselves
    if (!isKetua && !isOwner) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaRKAnggotaRepository(prisma);
    const useCase = new CreateRKAnggotaUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.rkAnggota?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
