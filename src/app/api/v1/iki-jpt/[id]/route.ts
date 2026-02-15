import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaIKIJPTRepository } from '@/infrastructure/database/repositories/PrismaIKIJPTRepository';
import { GetIKIJPTUseCase } from '@/core/use-cases/iki-jpt/GetIKIJPT';
import { UpdateIKIJPTUseCase } from '@/core/use-cases/iki-jpt/UpdateIKIJPT';
import { DeleteIKIJPTUseCase } from '@/core/use-cases/iki-jpt/DeleteIKIJPT';
import { UpdateIKIJPTSchema } from '@/shared/validations/iki-jpt.validation';
import { auth } from '@/infrastructure/auth/auth';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/iki-jpt/:id
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const repository = new PrismaIKIJPTRepository(prisma);
    const useCase = new GetIKIJPTUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.ikiJpt?.toJSON() });
  } catch (error) {
    console.error('Error fetching IKI-JPT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/iki-jpt/:id
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const validation = UpdateIKIJPTSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaIKIJPTRepository(prisma);
    const useCase = new UpdateIKIJPTUseCase(repository);
    const result = await useCase.execute({ id, data: validation.data });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: result.ikiJpt?.toJSON() });
  } catch (error) {
    console.error('Error updating IKI-JPT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/iki-jpt/:id
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const repository = new PrismaIKIJPTRepository(prisma);
    const useCase = new DeleteIKIJPTUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting IKI-JPT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
