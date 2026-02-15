import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaRKJPTRepository } from '@/infrastructure/database/repositories/PrismaRKJPTRepository';
import { CreateRKJPTUseCase } from '@/core/use-cases/rk-jpt/CreateRKJPT';
import { ListRKJPTUseCase } from '@/core/use-cases/rk-jpt/ListRKJPT';
import { CreateRKJPTSchema } from '@/shared/validations/rk-jpt.validation';
import { auth } from '@/infrastructure/auth/auth';

// GET /api/v1/rk-jpt - List all RKJPT
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const pegawaiId = searchParams.get('pegawaiId') || undefined;
    const organizationId = searchParams.get('organizationId') || undefined;
    const periodeId = searchParams.get('periodeId') || undefined;
    const unitKerjaId = searchParams.get('unitKerjaId') || undefined;

    const repository = new PrismaRKJPTRepository(prisma);
    const useCase = new ListRKJPTUseCase(repository);
    const result = await useCase.execute({
      filters: { pegawaiId, organizationId, periodeId, unitKerjaId },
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
    console.error('Error fetching RKJPT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/rk-jpt - Create new RKJPT
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check PPK authorization
    const isPPK = session?.user?.organizations?.some((org: any) => org.role === 'PPK');
    if (!isPPK) {
      return NextResponse.json({ error: 'Forbidden: Only PPK can create RKJPT' }, { status: 403 });
    }

    const body = await request.json();
    const validation = CreateRKJPTSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaRKJPTRepository(prisma);
    const useCase = new CreateRKJPTUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.rkjpt?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating RKJPT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
