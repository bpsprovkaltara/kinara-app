import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaKegiatanRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaKegiatanRKAnggotaRepository';
import { auth } from '@/infrastructure/auth/auth';
import { AssignRKAnggotaSchema } from '@/shared/validations/kegiatan.validation';
import { resolveAssignRKAnggotaUseCase } from '@/application/composition/kegiatan';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const repo = new PrismaKegiatanRKAnggotaRepository(prisma);
    const data = await repo.listByKegiatan(id);
    return NextResponse.json({ success: true, data: data.map((d) => d.toJSON()) });
  } catch (error) {
    console.error('Error listing kegiatan rk-anggota:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const body = await request.json();
    const v = AssignRKAnggotaSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: v.error.errors },
        { status: 400 },
      );
    }
    const useCase = resolveAssignRKAnggotaUseCase();
    const result = await useCase.execute({
      kegiatanId: id,
      rkAnggotaIds: v.data.rkAnggotaIds,
    });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json(
      { success: true, data: result.data?.map((d) => d.toJSON()) },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error assigning rk-anggota to kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
