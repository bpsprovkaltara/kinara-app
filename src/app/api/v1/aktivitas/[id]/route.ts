import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { GetAktivitasUseCase } from '@/core/use-cases/aktivitas/GetAktivitas';
import { UpdateAktivitasUseCase } from '@/core/use-cases/aktivitas/UpdateAktivitas';
import { DeleteAktivitasUseCase } from '@/core/use-cases/aktivitas/DeleteAktivitas';
import { updateAktivitasSchema } from '@/shared/validations/aktivitas.validation';
import { auth } from '@/infrastructure/auth/auth';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const pegawaiId = (session.user as any)?.pegawai?.id;

    const { evaluateAktivitasAccessPolicy } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const repo = new PrismaAktivitasRepository(prisma);
    const useCase = new GetAktivitasUseCase(repo);
    const result = await useCase.execute({ id });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ success: true, data: result.aktivitas?.toJSON() });
  } catch (error) {
    console.error('Error getting aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const pegawaiId = (session.user as any)?.pegawai?.id;

    const { evaluateAktivitasAccessPolicy } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const v = updateAktivitasSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: v.error.errors },
        { status: 400 },
      );
    }
    const repo = new PrismaAktivitasRepository(prisma);
    const useCase = new UpdateAktivitasUseCase(repo);
    const { startDate, dueDate, completedAt, ...rest } = v.data;
    const result = await useCase.execute({
      id,
      data: {
        ...rest,
        startDate: startDate === null ? null : startDate ? new Date(startDate) : undefined,
        dueDate: dueDate === null ? null : dueDate ? new Date(dueDate) : undefined,
        completedAt: completedAt === null ? null : completedAt ? new Date(completedAt) : undefined,
      },
    });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ success: true, data: result.aktivitas?.toJSON() });
  } catch (error) {
    console.error('Error updating aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const pegawaiId = (session.user as any)?.pegawai?.id;

    const { evaluateAktivitasAccessPolicy } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const repo = new PrismaAktivitasRepository(prisma);
    const useCase = new DeleteAktivitasUseCase(repo);
    const result = await useCase.execute({ id });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
