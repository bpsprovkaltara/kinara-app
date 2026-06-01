/**
 * API Route: Tim Anggota
 *
 * Handles listing and adding anggota (members) to a tim.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { PrismaPegawaiRepository } from '@/infrastructure/database/repositories/PrismaPegawaiRepository';
import { AddAnggotaTimUseCase } from '@/core/use-cases/tim/AddAnggotaTim';
import { AddAnggotaTimSchema } from '@/shared/validations/tim.validation';
import { auth } from '@/infrastructure/auth/auth';
import { isKetuaTim } from '@/shared/utils/check-authorization';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/tim/:id/anggota - List anggota tim with pegawai details
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const data = await prisma.anggotaTim.findMany({
      where: { 
        timId: id, 
        deletedAt: null,
        pegawai: {
          status: 'AKTIF'
        }
      },
      include: {
        pegawai: {
          select: {
            id: true,
            nip: true,
            namaLengkap: true,
            jabatan: true,
          },
        },
      },
      orderBy: [{ isKetua: 'desc' }, { createdAt: 'asc' }],
    });

    return NextResponse.json({
      success: true,
      data,
      total: data.length,
    });
  } catch (error) {
    console.error('Error fetching anggota tim:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/tim/:id/anggota - Add anggota to tim
/** POST — Membuat resource. */
export async function POST(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session || !session.user?.pegawai) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: timId } = await params;


    const role = session.user.pegawai.role;
    const pegawaiId = session.user.pegawai.id;
    
    console.log("[POST anggota] RBAC Check:", {
      email: session.user.email,
      role,
      pegawaiId,
      timId
    });

    const isAuthorized = ['PPK', 'ADMIN_HR', 'ATASAN'].includes(role);
    const isKetua = await isKetuaTim(prisma, pegawaiId, timId);

    console.log("[POST anggota] RBAC Result:", { isAuthorized, isKetua });

    if (!isAuthorized && !isKetua) {
      return NextResponse.json(
        { error: 'Forbidden: Hanya Admin, Admin HR, atau Ketua Tim yang dapat menambah anggota' },
        { status: 403 }
      );
    }
    const body = await request.json();
    const validation = AddAnggotaTimSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaAnggotaTimRepository(prisma);
    const pegawaiRepository = new PrismaPegawaiRepository(prisma);
    const useCase = new AddAnggotaTimUseCase(repository, pegawaiRepository);
    const result = await useCase.execute({
      timId,
      ...validation.data,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.anggotaTim?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error adding anggota tim:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
