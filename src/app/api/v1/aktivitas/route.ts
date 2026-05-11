import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { CreateAktivitasUseCase } from '@/core/use-cases/aktivitas/CreateAktivitas';
import { ListAktivitasUseCase } from '@/core/use-cases/aktivitas/ListAktivitas';
import { createAktivitasSchema } from '@/shared/validations/aktivitas.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR' || role === 'ADMIN';
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const sp = request.nextUrl.searchParams;
    const kegiatanRKAnggotaId = sp.get('kegiatanRKAnggotaId') || undefined;
    const rkAnggotaId = sp.get('rkAnggotaId') || undefined;
    const kegiatanId = sp.get('kegiatanId') || undefined;
    const status = sp.get('status') || undefined;
    const page = parseInt(sp.get('page') || '1', 10);
    const limit = parseInt(sp.get('limit') || '20', 10);

    const repository = new PrismaAktivitasRepository(prisma);
    const useCase = new ListAktivitasUseCase(repository);
    const result = await useCase.execute({
      filters: { kegiatanRKAnggotaId, rkAnggotaId, kegiatanId, status, page, limit },
    });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({
      success: true,
      data: result.data.map((a) => a.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('Error fetching aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const body = await request.json();
    const v = createAktivitasSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: v.error.errors },
        { status: 400 },
      );
    }

    const { evaluateCreateAktivitasAccess } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateCreateAktivitasAccess(prisma, pegawaiId, v.data.kegiatanRKAnggotaId);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaAktivitasRepository(prisma);
    const useCase = new CreateAktivitasUseCase(repository);
    const { startDate, dueDate, ...rest } = v.data;
    const result = await useCase.execute({
      ...rest,
      startDate: startDate ? new Date(startDate) : undefined,
      dueDate: dueDate ? new Date(dueDate) : undefined,
    });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json(
      { success: true, data: result.aktivitas?.toJSON() },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error creating aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
