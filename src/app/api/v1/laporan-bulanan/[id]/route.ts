/**
 * Modul: API: /api/v1/laporan-bulanan/[id]
 * Tanggung jawab: Route handler detail laporan bulanan; pola 5 langkah.
 *
 * Otorisasi:
 *   - GET: admin, ketua tim ybs, atau pemilik laporan.
 *   - DELETE: admin atau ketua tim ybs.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import {
  resolveGetLaporanBulananUseCase,
  resolveDeleteLaporanBulananUseCase,
} from '@/application/composition/laporan-bulanan';
import { evaluateLaporanBulananAccessPolicy } from '@/application/policies/access-laporan-bulanan-policy';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { prisma } from '@/infrastructure/database/prisma/client';
import { ok, noContent } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AppError } from '@/application/errors/AppError';
import type { LaporanScope } from '@/core/entities/LaporanBulanan';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';

/** GET — Detail laporan bulanan. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    // 1. Auth
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) throw new AppError('AUTHORIZATION_ERROR', 'Pegawai tidak ditemukan');

    // 2. Validasi params (tidak ada body validation untuk GET detail)
    const { id } = await params;

    // 3. Resolve use case
    const useCase = resolveGetLaporanBulananUseCase();

    // 4. Eksekusi
    const result = unwrap(await useCase.execute(id));

    // Otorisasi: cek akses ke laporan yang ditemukan.
    if (!isKepalaOrUmum(session)) {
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
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) throw new AppError('AUTHORIZATION_ERROR', 'Pegawai tidak ditemukan');

    // 2. Validasi params
    const { id } = await params;

    // 3. Resolve use case (Get untuk cek keberadaan + otorisasi)
    const getUseCase = resolveGetLaporanBulananUseCase();
    const found = unwrap(await getUseCase.execute(id));

    // Otorisasi: hanya admin atau ketua tim ybs yang bisa hapus.
    if (!isKepalaOrUmum(session)) {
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
    unwrap(await deleteUseCase.execute(id));

    // 5. Map respons
    return noContent();
  });
}
