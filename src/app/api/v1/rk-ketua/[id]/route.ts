/**
 * Modul: API: /api/v1/rk-ketua/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 *
 * Aturan otorisasi PATCH:
 * - Kepala/Bagian Umum (isAdmin): boleh mengedit semua field termasuk status DISETUJUI/REVISI.
 * - Ketua Tim pemilik (isOwner): boleh mengedit, status otomatis jadi DIAJUKAN.
 * - Selain itu: 403 Forbidden.
 *
 * Aturan otorisasi DELETE:
 * - Kepala/Bagian Umum (isKepalaOrUmum): boleh menghapus.
 * - Ketua Tim pemilik: boleh menghapus timnya sendiri.
 * - Selain itu: 403 Forbidden.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveRKKetuaRepository,
  resolveGetRKKetuaUseCase,
  resolveUpdateRKKetuaUseCase,
  resolveDeleteRKKetuaUseCase,
} from '@/application/composition/rk-ketua';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, noContent } from '@/interface-adapters/http/api-response';
import { UpdateRKKetuaSchema } from '@/shared/validations/rk-ketua.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { isKepala, isKepalaOrUmum } from '@/application/policies/role-policy';
import { getPegawaiIdFromSession, requirePegawaiId } from '@/interface-adapters/http/session';
import type { AuthSession } from '@/interface-adapters/http/session';
import { isKetuaTim } from '@/application/policies/team-membership';

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource. */
export async function GET(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    // Scope domain fail-closed: session tanpa pegawai → tidak menemukan apa pun
    const pegawai = session.user?.pegawai;
    const scope = {
      pegawaiId: pegawai?.id ?? '__no_pegawai__',
      role: pegawai?.role ?? '',
      unitKerjaId: pegawai?.unitKerja?.id ?? null,
    };

    const repository = resolveRKKetuaRepository();
    const rkKetua = await repository.findByIdInScope(id, scope);

    if (!rkKetua) {
      throw new NotFoundError('RK Ketua not found');
    }

    return ok(rkKetua.toJSON());
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const pegawaiId = requirePegawaiId(session);

    // isKepala: satu-satunya role yang boleh menyetujui atau meminta revisi RK Ketua
    const userIsKepala = isKepala(session);
    const userIsAdmin = isKepalaOrUmum(session);

    const body = await request.json();
    const validation = UpdateRKKetuaSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    // Ambil entity via use case untuk mendapatkan timId dan status sebelumnya
    const getResult = unwrap(await resolveGetRKKetuaUseCase().execute({ id }));
    const rkKetua = getResult.rkKetua;
    const previousStatus = rkKetua.status;

    // Cek kepemilikan: ketua tim dari tim yang bersangkutan
    const isOwner = await isKetuaTim(prisma, pegawaiId, rkKetua.timId);

    if (!userIsAdmin && !isOwner) {
      throw new AuthorizationError('Forbidden');
    }

    const updateData = { ...validation.data };
    const requestedStatus = updateData.status;

    if (requestedStatus === 'DISETUJUI' || requestedStatus === 'REVISI') {
      // Hanya Kepala yang boleh menyetujui atau meminta revisi
      if (!userIsKepala) {
        throw new AuthorizationError(
          'Hanya Kepala yang dapat menyetujui atau meminta revisi rencana kinerja ketua',
        );
      }
    } else if (isOwner && !userIsAdmin) {
      updateData.status = 'DIAJUKAN';
    }

    const useCase = resolveUpdateRKKetuaUseCase();
    const result = unwrap(await useCase.execute({ id, data: updateData }));

    // Notifikasi perubahan status — best-effort, ekstrak ke notification-service
    if (updateData.status && updateData.status !== previousStatus) {
      const {
        notifyRKKetuaSubmitted,
        notifyRKKetuaReviewed,
      } = await import('@/application/services/notification-service');

      if (updateData.status === 'DIAJUKAN') {
        await notifyRKKetuaSubmitted({
          rkKetuaName: rkKetua.name,
          rkKetuaCode: rkKetua.code,
        });
      } else if (updateData.status === 'DISETUJUI' || updateData.status === 'REVISI') {
        await notifyRKKetuaReviewed({
          timId: rkKetua.timId,
          status: updateData.status,
          rkKetuaName: rkKetua.name,
          rkKetuaCode: rkKetua.code,
        });
      }
    }

    await invalidatePlanningViews();

    return ok(result.rkKetua?.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const pegawaiId = getPegawaiIdFromSession(session);

    // Ambil entity untuk verifikasi kepemilikan dan keberadaan
    const getResult = unwrap(await resolveGetRKKetuaUseCase().execute({ id }));
    const rkKetua = getResult.rkKetua;

    // Izinkan bila admin (Kepala/Bagian Umum) atau ketua tim dari tim yang bersangkutan
    const userIsAdmin = isKepalaOrUmum(session);
    const isOwner = pegawaiId
      ? await isKetuaTim(prisma, pegawaiId, rkKetua.timId)
      : false;

    if (!userIsAdmin && !isOwner) {
      throw new AuthorizationError('Forbidden');
    }

    const useCase = resolveDeleteRKKetuaUseCase();
    unwrap(await useCase.execute({ id }));

    await invalidatePlanningViews();

    return noContent();
  });
}
