import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaIKIJPTRepository } from '@/infrastructure/database/repositories/PrismaIKIJPTRepository';
import { CreateIKIJPTUseCase } from '@/core/use-cases/iki-jpt/CreateIKIJPT';
import { ListIKIJPTUseCase } from '@/core/use-cases/iki-jpt/ListIKIJPT';
import { CreateIKIJPTSchema } from '@/shared/validations/iki-jpt.validation';
import { auth } from '@/infrastructure/auth/auth';

// GET /api/v1/iki-jpt - List all IKI-JPT
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const rkJptId = searchParams.get('rkJptId') || undefined;
    const organizationId = searchParams.get('organizationId') || undefined;
    const periodeId = searchParams.get('periodeId') || undefined;

    const repository = new PrismaIKIJPTRepository(prisma);
    const useCase = new ListIKIJPTUseCase(repository);
    const result = await useCase.execute({
      filters: { rkJptId, organizationId, periodeId },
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
    console.error('Error fetching IKI-JPT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/iki-jpt - Create new IKI-JPT
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check PPK authorization
    const isPPK = session?.user?.organizations?.some((org: any) => org.role === 'PPK');
    if (!isPPK) {
      return NextResponse.json({ error: 'Forbidden: Only PPK can create IKI-JPT' }, { status: 403 });
    }

    const body = await request.json();

    // Auto-fill periodeId if not provided - use first active periode
    if (!body.periodeId && body.organizationId) {
      const activePeriode = await prisma.periodeKinerja.findFirst({
        where: {
          organizationId: body.organizationId,
          isActive: true,
          deletedAt: null,
        },
        select: { id: true },
        orderBy: { createdAt: 'desc' },
      });
      if (activePeriode) {
        body.periodeId = activePeriode.id;
      } else {
        return NextResponse.json(
          { error: 'No active periode found for this organization' },
          { status: 400 }
        );
      }
    }

    const validation = CreateIKIJPTSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaIKIJPTRepository(prisma);
    const useCase = new CreateIKIJPTUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.ikiJpt?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating IKI-JPT:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
