/**
 * Modul: API: /api/v1/aktivitas/[id]/lampiran
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { createLampiranSchema } from '@/shared/validations/aktivitas-lampiran.validation';
import {
  resolveCreateAktivitasLampiranUseCase,
  resolveListAktivitasLampiranUseCase,
} from '@/application/composition/aktivitas-lampiran';
import { canAccessAktivitas, getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';

/** GET — Daftar/filter resource. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;
    const access = await canAccessAktivitas(prisma, pegawaiId, id);
    if (!access.canAccess) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const useCase = resolveListAktivitasLampiranUseCase();
    const result = await useCase.execute(id);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({
      success: true,
      data: result.data.map((l) => l.toJSON()),
    });
  } catch (error) {
    console.error('List lampiran error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** POST — Membuat resource. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: aktivitasId } = await params;
    const access = await canAccessAktivitas(prisma, pegawaiId, aktivitasId);
    if (!access.canAccess) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const v = createLampiranSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const useCase = resolveCreateAktivitasLampiranUseCase();
    const result = await useCase.execute({
      aktivitasId,
      jenis: v.data.jenis,
      judul: v.data.judul,
      url: v.data.url || undefined,
      filePath: v.data.filePath,
      originalFileName: v.data.originalFileName,
      mimeType: v.data.mimeType,
      sizeBytes: v.data.sizeBytes != null ? BigInt(v.data.sizeBytes) : undefined,
      uploadedById: pegawaiId,
    });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    await invalidatePlanningViews();

    return NextResponse.json({ success: true, data: result.lampiran?.toJSON() }, { status: 201 });
  } catch (error) {
    console.error('Create lampiran error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
