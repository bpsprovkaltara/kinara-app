/**
 * Modul: API: /api/v1/rk-ketua
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 *
 * Aturan otorisasi POST:
 * - KEPALA: boleh membuat untuk tim mana pun, status otomatis DISETUJUI
 * - Ketua Tim yang bersangkutan: boleh membuat untuk timnya sendiri, status DRAFT
 * - Selain itu: 403 Forbidden
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveRKKetuaRepository,
  resolveCreateRKKetuaUseCase,
} from '@/application/composition/rk-ketua';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { CreateRKKetuaSchema, RKKetuaListQuerySchema } from '@/shared/validations/rk-ketua.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { isKepala } from '@/application/policies/role-policy';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import type { AuthSession } from '@/interface-adapters/http/session';
import { isKetuaTim } from '@/application/policies/team-membership';

function parseListQuery(searchParams: URLSearchParams) {
  return RKKetuaListQuerySchema.safeParse({
    ikuId: searchParams.get('ikuId') || undefined,
    timId: searchParams.get('timId') || undefined,
    page: searchParams.get('page') || undefined,
    limit: searchParams.get('limit') || undefined,
  });
}

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const query = parseListQuery(request.nextUrl.searchParams);
    if (!query.success) {
      throw new ValidationError('Validation failed', query.error.errors);
    }

    const { page = 1, limit = 20, ...filters } = query.data;

    // Derive scope domain dari session untuk pembatasan akses list.
    // Selalu kirim scope (fail-closed): session tanpa pegawai → scope
    // role kosong yang di-resolve repo menjadi "tidak melihat apa pun".
    const pegawai = session.user?.pegawai;
    const scope = {
      pegawaiId: pegawai?.id ?? '__no_pegawai__',
      role: pegawai?.role ?? '',
      unitKerjaId: pegawai?.unitKerja?.id ?? null,
    };

    const repository = resolveRKKetuaRepository();
    const [data, total] = await Promise.all([
      repository.findAllInScope({ ...filters, page, limit }, scope),
      repository.countInScope(filters, scope),
    ]);

    return ok(data.map((item) => item.toJSON()), {
      total,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateRKKetuaSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const userIsKepala = isKepala(session);
    const pegawaiId = getPegawaiIdFromSession(session);

    // Cek apakah user adalah ketua dari tim yang dituju
    const isKetuaOfTim = !userIsKepala && pegawaiId
      ? await isKetuaTim(prisma, pegawaiId, validation.data.timId)
      : false;

    if (!userIsKepala && !isKetuaOfTim) {
      throw new AuthorizationError(
        'Forbidden: Hanya Kepala atau Ketua Tim yang dapat membuat Rencana Kinerja Ketua',
      );
    }

    // KEPALA langsung DISETUJUI; ketua tim mulai dari DRAFT
    const statusOverride = userIsKepala ? 'DISETUJUI' : 'DRAFT';
    const dataWithStatus = { ...validation.data, status: statusOverride };

    const useCase = resolveCreateRKKetuaUseCase();
    const result = unwrap(await useCase.execute(dataWithStatus));

    await invalidatePlanningViews();

    return created(result.rkKetua?.toJSON());
  });
}
