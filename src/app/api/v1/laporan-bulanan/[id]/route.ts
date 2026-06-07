/**
 * Modul: API: /api/v1/laporan-bulanan/[id]
 * Tanggung jawab: Route handler detail laporan bulanan; pola 5 langkah.
 *
 * Otorisasi:
 *   - GET: admin, ketua tim ybs, atau pemilik laporan.
 *   - DELETE: admin atau ketua tim ybs.
 */

import { NextRequest } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import {
  resolveGetLaporanBulananUseCase,
  resolveDeleteLaporanBulananUseCase,
} from '@/application/composition/laporan-bulanan';
import { evaluateLaporanBulananAccessPolicy } from '@/application/policies/access-laporan-bulanan-policy';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { hasAdminRole } from '@/shared/utils/has-admin-role';
import { prisma } from '@/infrastructure/database/prisma/client';
import { ok, noContent } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AppError } from '@/application/errors/AppError';
import type { LaporanScope } from '@/core/entities/LaporanBulanan';

/** GET — Detail laporan bulanan. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    // 1. Auth
    const session = await auth();
    if (!session) throw new AppError('AUTHORIZATION_ERROR', 'Unauthorized');

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) throw new AppError('AUTHORIZATION_ERROR', 'Pegawai tidak ditemukan');

    // 2. Validasi params (tidak ada body validation untuk GET detail)
    const { id } = await params;

    // 3. Resolve use case
    const useCase = resolveGetLaporanBulananUseCase();

    // 4. Eksekusi
    const result = await useCase.execute(id);
    if (!result.success) throw new AppError('NOT_FOUND', result.error ?? 'Laporan tidak ditemukan');

    // Otorisasi: cek akses ke laporan yang ditemukan
    if (!hasAdminRole(session)) {
      const laporan = result.laporan;
      const decision = await evaluateLaporanBulananAccessPolicy(
        prisma,
        pegawaiId,
        laporan.scope as LaporanScope,
        laporan.timId,
        laporan.pegawaiId,
      );
      if (!decision.allowed) {
        throw new AppError('AUTHORIZATION_ERROR', decision.reason ?? 'Akses ditolak');
      }
    }

    // 5. Map respons
    return ok(result.laporan.toJSON());
  });
}

/** DELETE — Soft delete laporan bulanan. */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    // 1. Auth
    const session = await auth();
    if (!session) throw new AppError('AUTHORIZATION_ERROR', 'Unauthorized');

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) throw new AppError('AUTHORIZATION_ERROR', 'Pegawai tidak ditemukan');

    // 2. Validasi params
    const { id } = await params;

    // 3. Resolve use case (Get untuk cek keberadaan + otorisasi)
    const getUseCase = resolveGetLaporanBulananUseCase();
    const found = await getUseCase.execute(id);
    if (!found.success) throw new AppError('NOT_FOUND', found.error ?? 'Laporan tidak ditemukan');

    // Otorisasi: hanya admin atau ketua tim ybs yang bisa hapus
    if (!hasAdminRole(session)) {
      const laporan = found.laporan;
      const decision = await evaluateLaporanBulananAccessPolicy(
        prisma,
        pegawaiId,
        laporan.scope as LaporanScope,
        laporan.timId,
        laporan.pegawaiId,
      );
      if (!decision.allowed || !decision.context?.isKetua) {
        throw new AppError('AUTHORIZATION_ERROR', 'Hanya admin atau ketua tim yang dapat menghapus laporan');
      }
    }

    // 4. Eksekusi delete
    const deleteUseCase = resolveDeleteLaporanBulananUseCase();
    const result = await deleteUseCase.execute(id);
    if (!result.success) throw new AppError('APPLICATION_ERROR', result.error ?? 'Gagal menghapus laporan');

    // 5. Map respons
    return noContent();
  });
}
