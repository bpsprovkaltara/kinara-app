/**
 * Modul: API: /api/v1/rk-anggota/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 * Tidak ada raw prisma.<model>.<query> di sini — hanya policy + use case + notif-service.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveRKAnggotaRepository,
  resolveUpdateRKAnggotaUseCase,
  resolveDeleteRKAnggotaUseCase,
  resolveGetRKAnggotaUseCase,
} from '@/application/composition/rk-anggota';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, noContent } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { UpdateRKAnggotaSchema } from '@/shared/validations/rk-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { evaluateRKAnggotaAccessPolicy } from '@/application/policies/access-rk-anggota-policy';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import type { AuthSession } from '@/interface-adapters/http/session';

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource. */
export async function GET(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Derive scope domain fail-closed dari session
    const pegawai = session.user?.pegawai;
    const scope = {
      pegawaiId: pegawai?.id ?? '__no_pegawai__',
      role: pegawai?.role ?? '',
      unitKerjaId: pegawai?.unitKerja?.id ?? null,
    };

    const repository = resolveRKAnggotaRepository();
    const rkAnggota = await repository.findByIdInScope(id, scope);

    if (!rkAnggota) {
      throw new NotFoundError('RK Anggota not found');
    }

    return ok(rkAnggota.toJSON());
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Authorization: cek akses ke RK Anggota ini
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError('Forbidden');
    }

    const body = await request.json();
    const validation = UpdateRKAnggotaSchema.safeParse(body);
    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const updateData = { ...validation.data };

    const isKetua = decision.context?.isKetua;
    const isOwner = decision.context?.isOwner;
    const requestedStatus = updateData.status;

    if (requestedStatus === 'DISETUJUI') {
      if (!isKetua) {
        throw new AuthorizationError(
          'Hanya Ketua Tim yang dapat menyetujui rencana kinerja',
        );
      }
    } else if (isOwner && !isKetua) {
      // Anggota biasa yang mengubah: status otomatis jadi DIAJUKAN
      updateData.status = 'DIAJUKAN';
    }

    // Ambil status sebelumnya via use case agar tidak perlu raw prisma di route
    const prevResult = unwrap(await resolveGetRKAnggotaUseCase().execute({ id }));
    const previousStatus = prevResult.rkAnggota.status;
    const rkAnggotaName = prevResult.rkAnggota.name;
    const rkAnggotaCode = prevResult.rkAnggota.code;

    const useCase = resolveUpdateRKAnggotaUseCase();
    const result = unwrap(await useCase.execute({ id, data: updateData }));

    // Trigger notifikasi saat status berubah — best-effort via notification-service
    if (updateData.status && updateData.status !== previousStatus) {
      const {
        notifyRKAnggotaSubmitted,
        notifyRKAnggotaReviewed,
      } = await import('@/application/services/notification-service');

      if (updateData.status === 'DIAJUKAN') {
        // Beritahu Ketua Tim bahwa RK Anggota telah diajukan
        await notifyRKAnggotaSubmitted({
          rkAnggotaId: id,
          rkAnggotaName,
          rkAnggotaCode,
        });
      } else if (updateData.status === 'DISETUJUI' || updateData.status === 'REVISI') {
        // Beritahu semua anggota hasil review
        await notifyRKAnggotaReviewed({
          rkAnggotaId: id,
          status: updateData.status,
          rkAnggotaName,
          rkAnggotaCode,
        });
      }
    }

    await invalidatePlanningViews();

    return ok(result.rkAnggota?.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete). */
export async function DELETE(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Authorization: cek akses ke RK Anggota ini
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError('Forbidden');
    }

    const useCase = resolveDeleteRKAnggotaUseCase();
    unwrap(await useCase.execute({ id }));

    await invalidatePlanningViews();

    return noContent();
  });
}
