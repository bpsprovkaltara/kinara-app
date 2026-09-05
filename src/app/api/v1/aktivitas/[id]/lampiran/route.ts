/**
 * Modul: API: /api/v1/aktivitas/[id]/lampiran
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { createLampiranSchema } from '@/shared/validations/aktivitas-lampiran.validation';
import {
  resolveCreateAktivitasLampiranUseCase,
  resolveListAktivitasLampiranUseCase,
} from '@/application/composition/aktivitas-lampiran';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { claimStagedUploadAsLampiran, evaluateAktivitasAccessPolicy } from '@/application/composition/policies';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';
import { ok, created } from '@/interface-adapters/http/api-response';
import { AktivitasLampiran } from '@/core/entities/AktivitasLampiran';

/** GET — Daftar/filter resource. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });
    const { id } = await params;
    const access = await evaluateAktivitasAccessPolicy(pegawaiId, id);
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
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });
    const { id: aktivitasId } = await params;
    const access = await evaluateAktivitasAccessPolicy(pegawaiId, aktivitasId);
    if (!access.allowed) throw new AuthorizationError('Forbidden');

    const body = await request.json();
    const v = createLampiranSchema.safeParse(body);
    if (!v.success) throw new ValidationError('Validation failed', v.error.issues);

    let lampiran: AktivitasLampiran | undefined;
    if (v.data.filePath) {
      // Claim staged upload + create lampiran atomik di staged-upload-service.
      const row = await claimStagedUploadAsLampiran({
        stagedPath: v.data.filePath,
        pegawaiId,
        aktivitasId,
        jenis: v.data.jenis,
        judul: v.data.judul,
      });
      lampiran = new AktivitasLampiran(row);
    } else {
      const useCase = resolveCreateAktivitasLampiranUseCase();
      const result = unwrap(await useCase.execute({
        aktivitasId,
        jenis: v.data.jenis,
        judul: v.data.judul,
        url: v.data.url || undefined,
        uploadedById: pegawaiId,
      }));
      lampiran = result.lampiran;
    }
    await invalidatePlanningViews();

    return created(lampiran?.toJSON());
  });
}
