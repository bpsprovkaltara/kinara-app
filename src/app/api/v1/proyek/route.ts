/**
 * API Route: Proyek
 *
 * Handles CRUD operations for Proyek (Projects).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaProyekRepository } from '@/infrastructure/database/repositories/PrismaProyekRepository';
import { CreateProyekUseCase } from '@/core/use-cases/proyek/CreateProyek';
import { CreateProyekSchema } from '@/shared/validations/proyek.validation';
import { auth } from '@/infrastructure/auth/auth';

// GET /api/v1/proyek - List all proyek with relations
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const rkKetuaId = searchParams.get('rkKetuaId') || undefined;
    const picId = searchParams.get('picId') || undefined;
    const search = searchParams.get('search') || undefined;

    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    const repository = new PrismaProyekRepository(prisma);
    const filters = { rkKetuaId, picId, page, limit };
    const [data, total] = await Promise.all([
      repository.findAll(filters),
      repository.count(filters),
    ]);

    return NextResponse.json({ success: true, data, total });
  } catch (error) {
    console.error('Error fetching proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/proyek - Create new proyek
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateProyekSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaProyekRepository(prisma);
    const useCase = new CreateProyekUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.proyek?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
