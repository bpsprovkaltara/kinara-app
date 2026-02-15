/**
 * API Route: Tim
 *
 * Handles CRUD operations for tim (teams) following Clean Architecture.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { CreateTimUseCase } from '@/core/use-cases/tim/CreateTim';
import { CreateTimSchema } from '@/shared/validations/tim.validation';
import { auth } from '@/infrastructure/auth/auth';

// GET /api/v1/tim - List all tim with relations
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const organizationId = searchParams.get('organizationId') || undefined;
    const search = searchParams.get('search') || undefined;

    const where: Record<string, unknown> = { deletedAt: null };
    if (organizationId) where.organizationId = organizationId;
    if (search) {
      where.name = { contains: search, mode: 'insensitive' };
    }

    const [data, total] = await Promise.all([
      prisma.tim.findMany({
        where,
        include: {
          anggota: {
            where: { deletedAt: null },
            select: {
              id: true,
              isKetua: true,
              pegawai: {
                select: { id: true, namaLengkap: true },
              },
            },
            orderBy: { isKetua: 'desc' },
          },
          _count: {
            select: {
              rkKetua: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.tim.count({ where }),
    ]);

    return NextResponse.json({ success: true, data, total });
  } catch (error) {
    console.error('Error fetching tim:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/tim - Create new tim
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateTimSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaTimRepository(prisma);
    const useCase = new CreateTimUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.tim?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating tim:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
