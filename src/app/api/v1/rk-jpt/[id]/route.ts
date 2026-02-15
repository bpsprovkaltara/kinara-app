import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaRKJPTRepository } from '@/infrastructure/database/repositories/PrismaRKJPTRepository';
import { GetRKJPTUseCase } from '@/core/use-cases/rk-jpt/GetRKJPT';
import { UpdateRKJPTUseCase } from '@/core/use-cases/rk-jpt/UpdateRKJPT';
import { DeleteRKJPTUseCase } from '@/core/use-cases/rk-jpt/DeleteRKJPT';
import { UpdateRKJPTSchema } from '@/shared/validations/rk-jpt.validation';
import { auth } from '@/infrastructure/auth/auth';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/rk-jpt/:id
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const repository = new PrismaRKJPTRepository(prisma);
    const useCase = new GetRKJPTUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.rkjpt?.toJSON() });
  } catch (error) {
    console.error('Error fetching RKJPT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/rk-jpt/:id
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const validation = UpdateRKJPTSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaRKJPTRepository(prisma);
    const useCase = new UpdateRKJPTUseCase(repository);
    const result = await useCase.execute({ id, data: validation.data });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: result.rkjpt?.toJSON() });
  } catch (error) {
    console.error('Error updating RKJPT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/rk-jpt/:id
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const repository = new PrismaRKJPTRepository(prisma);
    const useCase = new DeleteRKJPTUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting RKJPT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
