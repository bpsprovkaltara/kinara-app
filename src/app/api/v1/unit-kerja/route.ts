/**
 * API Route: Unit Kerja
 *
 * Handles list and create operations for unit kerja.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaUnitKerjaRepository } from '@/infrastructure/database/repositories/PrismaUnitKerjaRepository';
import { CreateUnitKerjaUseCase } from '@/core/use-cases/unit-kerja/CreateUnitKerja';
import { CreateUnitKerjaSchema } from '@/shared/validations/unit-kerja.validation';
import { auth } from '@/infrastructure/auth/auth';

// GET /api/v1/unit-kerja - List unit kerja
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search') || undefined;

    const where: Record<string, unknown> = { deletedAt: null };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.unitKerja.findMany({
        where,
        include: {
          kepala: {
            select: { id: true, name: true },
          },
          _count: {
            select: { pegawai: true },
          },
        },
        orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
      }),
      prisma.unitKerja.count({ where }),
    ]);

    return NextResponse.json({ success: true, data, total });
  } catch (error) {
    console.error('Error fetching unit kerja:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/unit-kerja - Create new unit kerja
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateUnitKerjaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaUnitKerjaRepository(prisma);
    const useCase = new CreateUnitKerjaUseCase(repository);
    const result = await useCase.execute({
      name: validation.data.name,
      code: validation.data.code,
      sortOrder: validation.data.sortOrder,
      kepalaId: validation.data.kepalaId ?? undefined,
      slug: validation.data.slug ?? undefined,
      logo: validation.data.logo ?? undefined,
      address: validation.data.address ?? undefined,
      phone: validation.data.phone ?? undefined,
      email: validation.data.email ?? undefined,
      timezone: validation.data.timezone ?? undefined,
      createdById: session.user.id,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      { success: true, data: result.unitKerja?.toJSON() },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating unit kerja:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
