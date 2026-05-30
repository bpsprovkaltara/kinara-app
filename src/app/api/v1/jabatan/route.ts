import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { CreateJabatanSchema } from '@/shared/validations/jabatan.validation';
import { hasAdminRole } from '@/shared/utils/has-admin-role';
import {
  resolveCreateJabatanUseCase,
  resolveListJabatanUseCase,
} from '@/application/composition/jabatan';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const sp = request.nextUrl.searchParams;
    const isActive = sp.get('isActive');
    const result = await resolveListJabatanUseCase().execute({
      search: sp.get('search') || undefined,
      jenisJabatan: sp.get('jenisJabatan') || undefined,
      isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
      page: parseInt(sp.get('page') || '1', 10),
      limit: parseInt(sp.get('limit') || '100', 10),
    });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({
      success: true,
      data: result.data.map((j) => j.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('Jabatan list error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasAdminRole(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const v = CreateJabatanSchema.safeParse(await request.json());
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const result = await resolveCreateJabatanUseCase().execute(v.data);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({ success: true, data: result.jabatan?.toJSON() }, { status: 201 });
  } catch (error) {
    console.error('Create jabatan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
