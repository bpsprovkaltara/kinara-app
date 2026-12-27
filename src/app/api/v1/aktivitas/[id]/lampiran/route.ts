/**
 * Modul: API: /api/v1/aktivitas/[id]/lampiran
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { createLampiranSchema } from '@/shared/validations/aktivitas-lampiran.validation';
import {
  resolveCreateAktivitasLampiranUseCase,
  resolveListAktivitasLampiranUseCase,
} from '@/application/composition/aktivitas-lampiran';
import { resolveCreateDriveLampiranUseCase } from '@/application/composition/google-drive';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import {
  evaluateAktivitasAccessPolicy,
  evaluateAktivitasQuickStatusAccess,
} from '@/application/policies/access-aktivitas-policy';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ConflictError } from '@/application/errors/ConflictError';
import { ValidationError } from '@/application/errors/ValidationError';
import { ok, created } from '@/interface-adapters/http/api-response';
import { AktivitasLampiran } from '@/core/entities/AktivitasLampiran';
import { isGoogleDriveEnabled } from '@/shared/config/google-drive';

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

    const anggota = await evaluateAktivitasQuickStatusAccess(prisma, pegawaiId, id);

    const useCase = resolveListAktivitasLampiranUseCase();
    const result = unwrap(await useCase.execute(id, { pegawaiId, isAnggota: anggota.allowed }));

    return ok(result.data.map(({ lampiran, canDelete }) => ({ ...lampiran.toJSON(), canDelete })));
  });
}

/** POST — Membuat resource. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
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

    let lampiran: AktivitasLampiran | undefined;
    if (v.data.storage === 'GDRIVE' && v.data.filePath) {
      const driveUseCase = resolveCreateDriveLampiranUseCase();
      if (!driveUseCase) throw new ValidationError('Integrasi Google Drive belum diaktifkan');
      lampiran = unwrap(await driveUseCase.execute({
        aktivitasId,
        pegawaiId,
        jenis: v.data.jenis,
        judul: v.data.judul,
        filePath: v.data.filePath,
      }));
    } else if (v.data.filePath) {
      // Drive hidup: berkas wajib ke Drive. Tidak dialihkan otomatis karena tautannya bisa dibuka siapa pun,
      // sedangkan klien lama belum menampilkan peringatannya.
      if (isGoogleDriveEnabled()) {
        throw new ConflictError('Berkas bukti dukung harus disimpan ke Google Drive. Muat ulang halaman lalu coba lagi', {
          reason: 'GOOGLE_DRIVE_REQUIRED',
        });
      }
      const row = await prisma.$transaction(async (tx) => {
        const staged = await tx.stagedUpload.findUnique({ where: { storedPath: v.data.filePath } });
        if (!staged || staged.pegawaiId !== pegawaiId || staged.claimedAt) {
          throw new AuthorizationError('Staged upload tidak tersedia');
        }
        const createdRow = await tx.aktivitasLampiran.create({
          data: {
            aktivitasId,
            jenis: v.data.jenis,
            judul: v.data.judul,
            filePath: staged.storedPath,
            originalFileName: staged.originalFileName,
            mimeType: staged.mimeType,
            sizeBytes: staged.sizeBytes,
            uploadedById: pegawaiId,
            storage: 'LOCAL',
            status: 'PENDING',
          },
        });
        const claim = await tx.stagedUpload.updateMany({
          where: { id: staged.id, pegawaiId, claimedAt: null },
          data: { claimedAt: new Date(), lampiranId: createdRow.id },
        });
        if (claim.count !== 1) throw new AuthorizationError('Staged upload tidak tersedia');
        return createdRow;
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
