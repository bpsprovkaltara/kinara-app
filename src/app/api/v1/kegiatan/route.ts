import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { CreateKegiatanSchema } from '@/shared/validations/kegiatan.validation';
import {
  resolveCreateKegiatanUseCase,
  resolveListKegiatanUseCase,
} from '@/application/composition/kegiatan';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateKegiatanAccessPolicy } from '@/application/policies/access-kegiatan-policy';
import { prisma } from '@/infrastructure/database/prisma/client';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const sp = request.nextUrl.searchParams;
    const proyekId = sp.get('proyekId') || undefined;
    const search = sp.get('search') || undefined;
    const page = parseInt(sp.get('page') || '1', 10);
    const limit = parseInt(sp.get('limit') || '20', 10);

    const useCase = resolveListKegiatanUseCase();
    const result = await useCase.execute({ filters: { proyekId, search, page, limit } });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({
      success: true,
      data: result.data.map((k) => k.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('Error listing kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const v = CreateKegiatanSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: v.error.errors },
        { status: 400 },
      );
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const decision = await evaluateKegiatanAccessPolicy(prisma, pegawaiId, v.data.proyekId);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const useCase = resolveCreateKegiatanUseCase();
    const result = await useCase.execute(v.data);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({ success: true, data: result.kegiatan?.toJSON() }, { status: 201 });
  } catch (error) {
    console.error('Error creating kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
