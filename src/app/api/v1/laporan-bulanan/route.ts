/**
 * Modul: API: /api/v1/laporan-bulanan
 * Tanggung jawab: Route handler REST; pola 5 langkah:
 *   1. auth, 2. validasi Zod, 3. resolve use case, 4. eksekusi, 5. map respons.
 *
 * Otorisasi:
 *   - GET: semua pegawai — admin: semua; lainnya: laporan TIM dari tim yang
 *     diketuai dan laporan PEGAWAI milik sendiri/anggota tim yang diketuai
 *     (sama dengan policy detail).
 *   - POST (generate): admin atau ketua tim ybs.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import {
  LaporanBulananListQuerySchema,
  GenerateLaporanBulananSchema,
} from '@/shared/validations/laporan-bulanan.validation';
import {
  resolveListLaporanBulananUseCase,
  resolveGenerateLaporanBulananUseCase,
} from '@/application/composition/laporan-bulanan';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { isKetuaTim, isKetuaOfPegawai } from '@/application/policies/team-membership';
import { getLaporanBulananVisibility } from '@/application/policies/access-laporan-bulanan-policy';
import type { LaporanBulananFilters } from '@/core/repositories/ILaporanBulananRepository';
import { prisma } from '@/infrastructure/database/prisma/client';
import { ok, created } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AppError } from '@/application/errors/AppError';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';

/** GET — Daftar laporan bulanan dengan filter. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    // 1. Auth
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) throw new AppError('AUTHORIZATION_ERROR', 'Pegawai tidak ditemukan');

    // 2. Validasi query params
    const sp = request.nextUrl.searchParams;
    const query = LaporanBulananListQuerySchema.safeParse({
      scope: sp.get('scope') || undefined,
      timId: sp.get('timId') || undefined,
      pegawaiId: sp.get('pegawaiId') || undefined,
      tahun: sp.get('tahun') || undefined,
      bulan: sp.get('bulan') || undefined,
      periodeKinerjaId: sp.get('periodeKinerjaId') || undefined,
      page: sp.get('page') || undefined,
      limit: sp.get('limit') || undefined,
    });
    if (!query.success) {
      throw new AppError('VALIDATION_ERROR', 'Parameter tidak valid', query.error.errors);
    }

    const filters: LaporanBulananFilters = { ...query.data };

    // Non-admin dibatasi ke laporan yang lolos policy detail; filter timId/
    // pegawaiId dari query hanya mempersempit di dalam batas ini, sehingga
    // target yang tidak berhak menghasilkan daftar kosong.
    if (!isKepalaOrUmum(session)) {
      filters.visibleTo = await getLaporanBulananVisibility(prisma, pegawaiId);
    }

    // 3. Resolve use case
    const useCase = resolveListLaporanBulananUseCase();

    // 4. Eksekusi
    const result = unwrap(await useCase.execute(filters));

    // 5. Map respons
    return ok(result.data.map((laporan) => laporan.toJSON()), { total: result.total });
  });
}

/** POST — Generate laporan bulanan (manual). */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    // 1. Auth
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) throw new AppError('AUTHORIZATION_ERROR', 'Pegawai tidak ditemukan');

    // 2. Validasi body
    const body = await request.json();
    const v = GenerateLaporanBulananSchema.safeParse(body);
    if (!v.success) {
      throw new AppError('VALIDATION_ERROR', 'Validasi gagal', v.error.errors);
    }

    const input = v.data;

    // Otorisasi: admin atau ketua tim ybs
    if (!isKepalaOrUmum(session)) {
      if (input.scope === 'TIM' && input.timId) {
        const isKetua = await isKetuaTim(prisma, pegawaiId, input.timId);
        if (!isKetua) {
          throw new AppError('AUTHORIZATION_ERROR', 'Hanya ketua tim yang dapat generate laporan tim');
        }
      } else if (input.scope === 'PEGAWAI' && input.pegawaiId) {
        // Pegawai hanya bisa generate laporan dirinya sendiri atau anggotanya (jika ketua)
        if (input.pegawaiId !== pegawaiId) {
          const isKetuaOfTarget = await isKetuaOfPegawai(prisma, pegawaiId, input.pegawaiId);
          if (!isKetuaOfTarget) {
            throw new AppError('AUTHORIZATION_ERROR', 'Tidak berwenang generate laporan pegawai lain');
          }
        }
      }
    }

    // 3. Resolve use case
    const useCase = resolveGenerateLaporanBulananUseCase();

    // 4. Eksekusi
    const result = unwrap(await useCase.execute({
      scope: input.scope,
      timId: input.timId ?? null,
      pegawaiId: input.pegawaiId ?? null,
      tahun: input.tahun,
      bulan: input.bulan,
      periodeKinerjaId: input.periodeKinerjaId ?? null,
      siklusPenugasanId: input.siklusPenugasanId ?? null,
      generatedById: pegawaiId,
    }));

    // 5. Map respons
    return created(result.laporan.toJSON());
  });
}
