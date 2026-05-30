import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { CreateBahanSchema } from '@/shared/validations/bahan.validation';
import { resolveCreateBahanUseCase, resolveListBahanUseCase } from '@/application/composition/bahan';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const sp = request.nextUrl.searchParams;
    const unitKerjaId = sp.get('unitKerjaId') || undefined;
    const jenis = sp.get('jenis') || undefined;
    const search = sp.get('search') || undefined;
    const page = parseInt(sp.get('page') || '1', 10);
    const limit = parseInt(sp.get('limit') || '20', 10);

    const useCase = resolveListBahanUseCase();
    const result = await useCase.execute({ unitKerjaId, jenis, search, page, limit });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({
      success: true,
      data: result.data.map((b) => b.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('List bahan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const v = CreateBahanSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const useCase = resolveCreateBahanUseCase();
    const result = await useCase.execute({ ...v.data, createdById: session.user?.id });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({ success: true, data: result.bahan?.toJSON() }, { status: 201 });
  } catch (error) {
    console.error('Create bahan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
