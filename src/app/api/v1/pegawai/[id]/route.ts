/**
 * API Route: Pegawai [id]
 *
 * Handles GET, PATCH, DELETE for a specific Pegawai.
 * Authorization: PPK or ADMIN_HR role required.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaPegawaiRepository } from '@/infrastructure/database/repositories/PrismaPegawaiRepository';
import { GetPegawaiUseCase } from '@/core/use-cases/pegawai/GetPegawai';
import { UpdatePegawaiUseCase } from '@/core/use-cases/pegawai/UpdatePegawai';
import { DeletePegawaiUseCase } from '@/core/use-cases/pegawai/DeletePegawai';
import { updatePegawaiSchema } from '@/shared/validations/pegawai.validation';
import { auth } from '@/infrastructure/auth/auth';
import { invalidateDashboardAndSearch } from '@/infrastructure/cache/api-cache-invalidation';

type Params = { params: Promise<{ id: string }> };

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR';
}

// GET /api/v1/pegawai/:id
/** GET — Detail satu resource. */
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const repository = new PrismaPegawaiRepository(prisma);
    const useCase = new GetPegawaiUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.pegawai?.toJSON() });
  } catch (error) {
    console.error('Error fetching pegawai:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/pegawai/:id
/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const validation = updatePegawaiSchema.safeParse(body);

    if (!validation.success) {
      console.error('[API VALIDATION ERROR]', JSON.stringify(validation.error.errors, null, 2));
      console.log('Received body:', body);
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaPegawaiRepository(prisma);
    const useCase = new UpdatePegawaiUseCase(repository);
    const result = await useCase.execute({ id, data: validation.data });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await invalidateDashboardAndSearch();

    return NextResponse.json({ success: true, data: result.pegawai?.toJSON() });
  } catch (error) {
    console.error('Error updating pegawai:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/pegawai/:id
/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const repository = new PrismaPegawaiRepository(prisma);
    const useCase = new DeletePegawaiUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await invalidateDashboardAndSearch();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting pegawai:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
