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
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';
import { ok, created } from '@/interface-adapters/http/api-response';

/** GET — Daftar/filter resource. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const { id } = await params;
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.allowed) throw new AuthorizationError('Forbidden');

    const useCase = resolveListAktivitasLampiranUseCase();
    const result = unwrap(await useCase.execute(id));

    return ok(result.data.map((l) => l.toJSON()));
  });
}

/** POST — Membuat resource. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const { id: aktivitasId } = await params;
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, aktivitasId);
    if (!access.allowed) throw new AuthorizationError('Forbidden');

    const body = await request.json();
    const v = createLampiranSchema.safeParse(body);
    if (!v.success) throw new ValidationError('Validation failed', v.error.errors);

    const useCase = resolveCreateAktivitasLampiranUseCase();
    const result = unwrap(await useCase.execute({
      aktivitasId,
      jenis: v.data.jenis,
      judul: v.data.judul,
      url: v.data.url || undefined,
      filePath: v.data.filePath,
      originalFileName: v.data.originalFileName,
      mimeType: v.data.mimeType,
      sizeBytes: v.data.sizeBytes != null ? BigInt(v.data.sizeBytes) : undefined,
      uploadedById: pegawaiId,
    }));
    await invalidatePlanningViews();

    return created(result.lampiran?.toJSON());
  });
}
