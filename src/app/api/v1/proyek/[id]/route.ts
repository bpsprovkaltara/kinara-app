/**
 * API Route: Proyek [id]
 *
 * Handles GET, PATCH, DELETE for a specific Proyek.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaProyekRepository } from '@/infrastructure/database/repositories/PrismaProyekRepository';
import { UpdateProyekUseCase } from '@/core/use-cases/proyek/UpdateProyek';
import { DeleteProyekUseCase } from '@/core/use-cases/proyek/DeleteProyek';
import { UpdateProyekSchema } from '@/shared/validations/proyek.validation';
import { auth } from '@/infrastructure/auth/auth';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/proyek/:id - with relations
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const data = await prisma.proyek.findUnique({
      where: { id },
      include: {
        rkKetua: {
          select: {
            id: true,
            code: true,
            name: true,
            tim: {
              select: {
                id: true,
                name: true,
                anggota: {
                  where: { deletedAt: null },
                  select: { pegawaiId: true },
                },
              },
            },
            iku: { select: { id: true, code: true, name: true } },
          },
        },
        pic: {
          select: {
            id: true,
            namaLengkap: true,
            jabatan: true,
          },
        },
        _count: {
          select: { rkAnggota: true, anggotaProyek: true },
        },
      },
    });

    if (!data || data.deletedAt) {
      return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/proyek/:id
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const validation = UpdateProyekSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaProyekRepository(prisma);
    const useCase = new UpdateProyekUseCase(repository);
    const result = await useCase.execute({ id, data: validation.data });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: result.proyek?.toJSON() });
  } catch (error) {
    console.error('Error updating proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/proyek/:id
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const repository = new PrismaProyekRepository(prisma);
    const useCase = new DeleteProyekUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
