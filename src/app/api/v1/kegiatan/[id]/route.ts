/**
 * Modul: API: /api/v1/kegiatan/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { UpdateKegiatanSchema } from '@/shared/validations/kegiatan.validation';
import {
  resolveDeleteKegiatanUseCase,
  resolveUpdateKegiatanUseCase,
} from '@/application/composition/kegiatan';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateKegiatanEditAccessPolicy } from '@/application/policies/access-kegiatan-policy';
import { prisma } from '@/infrastructure/database/prisma/client';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { PrismaKegiatanRepository } from '@/infrastructure/database/repositories/PrismaKegiatanRepository';
import { buildKegiatanListScope } from '@/shared/utils/api-list-scope';

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource. */
export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const repository = new PrismaKegiatanRepository(prisma);
    const kegiatan = await repository.findByIdInScope(id, buildKegiatanListScope(session));
    if (!kegiatan) return NextResponse.json({ error: 'Kegiatan not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: kegiatan.toJSON() });
  } catch (error) {
    console.error('Error getting kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** PATCH — Memperbarui resource. */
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

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const decision = await evaluateKegiatanEditAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const useCase = resolveUpdateKegiatanUseCase();
    const result = await useCase.execute({ id, data: v.data });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    await invalidatePlanningViews();
    return NextResponse.json({ success: true, data: result.kegiatan?.toJSON() });
  } catch (error) {
    console.error('Error updating kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const decision = await evaluateKegiatanEditAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const useCase = resolveDeleteKegiatanUseCase();
    const result = await useCase.execute({ id });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    await invalidatePlanningViews();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
