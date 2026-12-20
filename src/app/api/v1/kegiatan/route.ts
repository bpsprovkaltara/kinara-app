/**
 * Modul: API: /api/v1/kegiatan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { CreateKegiatanSchema, KegiatanListQuerySchema } from '@/shared/validations/kegiatan.validation';
import {
  resolveCreateKegiatanUseCase,
  resolveListKegiatanUseCase,
} from '@/application/composition/kegiatan';
import { evaluateKegiatanAccessPolicy } from '@/application/policies/access-kegiatan-policy';
import { prisma } from '@/infrastructure/database/prisma/client';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { requirePegawaiId } from '@/interface-adapters/http/session';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import type { AuthSession } from '@/interface-adapters/http/session';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const searchParams = request.nextUrl.searchParams;
    const validation = KegiatanListQuerySchema.safeParse({
      proyekId: searchParams.get('proyekId') || undefined,
      timId: searchParams.get('timId') || undefined,
      search: searchParams.get('search') || undefined,
      page: searchParams.get('page') || undefined,
      limit: searchParams.get('limit') || undefined,
    });
    if (!validation.success) {
      throw new ValidationError('Invalid filters', validation.error.errors);
    }

    const { proyekId, timId, search, page, limit } = validation.data;

    // Derive scope domain dari session untuk pembatasan akses list.
    // Selalu kirim scope (fail-closed): session tanpa pegawai → scope
    // role kosong yang di-resolve repo menjadi "tidak melihat apa pun".
    const pegawai = session.user?.pegawai;
    const scope = {
      pegawaiId: pegawai?.id ?? '__no_pegawai__',
      role: pegawai?.role ?? '',
      unitKerjaId: pegawai?.unitKerja?.id ?? null,
    };

    const useCase = resolveListKegiatanUseCase();
    const result = unwrap(
      await useCase.execute({ filters: { proyekId, timId, search, page, limit, scope } }),
    );

    return ok(result.data.map((k) => k.toJSON()), {
      total: result.total,
      pagination: buildPaginationMeta({ page, limit, total: result.total }),
    });
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const v = CreateKegiatanSchema.safeParse(body);
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    const pegawaiId = requirePegawaiId(session);

    const decision = await evaluateKegiatanAccessPolicy(prisma, pegawaiId, v.data.proyekId);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const useCase = resolveCreateKegiatanUseCase();
    const result = unwrap(await useCase.execute(v.data));
    await invalidatePlanningViews();

    return created(result.kegiatan?.toJSON());
  });
}
