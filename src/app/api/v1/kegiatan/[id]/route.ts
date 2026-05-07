import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { UpdateKegiatanSchema } from '@/shared/validations/kegiatan.validation';
import {
  resolveDeleteKegiatanUseCase,
  resolveGetKegiatanUseCase,
  resolveUpdateKegiatanUseCase,
} from '@/application/composition/kegiatan';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const useCase = resolveGetKegiatanUseCase();
    const result = await useCase.execute({ id });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ success: true, data: result.kegiatan?.toJSON() });
  } catch (error) {
    console.error('Error getting kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const body = await request.json();
    const v = UpdateKegiatanSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: v.error.errors },
        { status: 400 },
      );
    }
    const useCase = resolveUpdateKegiatanUseCase();
    const result = await useCase.execute({ id, data: v.data });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ success: true, data: result.kegiatan?.toJSON() });
  } catch (error) {
    console.error('Error updating kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const useCase = resolveDeleteKegiatanUseCase();
    const result = await useCase.execute({ id });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
