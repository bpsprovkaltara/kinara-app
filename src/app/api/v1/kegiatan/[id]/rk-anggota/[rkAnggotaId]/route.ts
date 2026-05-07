import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { resolveUnassignRKAnggotaUseCase } from '@/application/composition/kegiatan';

type Params = { params: Promise<{ id: string; rkAnggotaId: string }> };

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id, rkAnggotaId } = await params;
    const useCase = resolveUnassignRKAnggotaUseCase();
    const result = await useCase.execute({ kegiatanId: id, rkAnggotaId });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error unassigning rk-anggota:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
