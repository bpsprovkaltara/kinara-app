/**
 * API Route: RK Ketua
 *
 * Handles CRUD operations for RK Ketua (Rencana Kerja Ketua).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaRKKetuaRepository } from '@/infrastructure/database/repositories/PrismaRKKetuaRepository';
import { CreateRKKetuaUseCase } from '@/core/use-cases/rk-ketua/CreateRKKetua';
import { ListRKKetuaUseCase } from '@/core/use-cases/rk-ketua/ListRKKetua';
import { CreateRKKetuaSchema } from '@/shared/validations/rk-ketua.validation';
import { auth } from '@/infrastructure/auth/auth';

// GET /api/v1/rk-ketua - List all RK Ketua
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const ikiJptId = searchParams.get('ikiJptId') || undefined;
    const timId = searchParams.get('timId') || undefined;

    const repository = new PrismaRKKetuaRepository(prisma);
    const useCase = new ListRKKetuaUseCase(repository);
    const result = await useCase.execute({
      filters: { ikiJptId, timId },
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Enrich with IKI-JPT and Tim names for display
    const ids = result.data.map((item) => item.id);
    const enriched = ids.length > 0
      ? await prisma.rKKetua.findMany({
          where: { id: { in: ids } },
          select: {
            id: true,
            ikiJpt: { select: { code: true, name: true } },
            tim: { select: { name: true } },
            _count: { select: { proyek: true } },
          },
        })
      : [];
    const enrichMap = new Map(enriched.map((e) => [e.id, e]));

    return NextResponse.json({
      success: true,
      data: result.data.map((item) => {
        const json = item.toJSON();
        const extra = enrichMap.get(item.id);
        return {
          ...json,
          ikiJpt: extra?.ikiJpt ? { code: extra.ikiJpt.code, name: extra.ikiJpt.name } : null,
          tim: extra?.tim ? { name: extra.tim.name } : null,
          _count: extra?._count ?? { proyek: 0 },
        };
      }),
      total: result.total,
    });
  } catch (error) {
    console.error('Error fetching RK Ketua:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/rk-ketua - Create new RK Ketua
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateRKKetuaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaRKKetuaRepository(prisma);
    const useCase = new CreateRKKetuaUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.rkKetua?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating RK Ketua:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
