/**
 * API Route: Tim [id]
 *
 * Handles GET, PATCH, DELETE for a specific tim.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { GetTimUseCase } from '@/core/use-cases/tim/GetTim';
import { UpdateTimUseCase } from '@/core/use-cases/tim/UpdateTim';
import { DeleteTimUseCase } from '@/core/use-cases/tim/DeleteTim';
import { UpdateTimSchema } from '@/shared/validations/tim.validation';
import { auth } from '@/infrastructure/auth/auth';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/tim/:id
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const repository = new PrismaTimRepository(prisma);
    const useCase = new GetTimUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.tim?.toJSON() });
  } catch (error) {
    console.error('Error fetching tim:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/tim/:id
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const validation = UpdateTimSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaTimRepository(prisma);
    const useCase = new UpdateTimUseCase(repository);
    const result = await useCase.execute({ id, data: validation.data });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: result.tim?.toJSON() });
  } catch (error) {
    console.error('Error updating tim:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/tim/:id
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const repository = new PrismaTimRepository(prisma);
    const useCase = new DeleteTimUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting tim:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
