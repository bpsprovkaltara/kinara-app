/**
 * Modul: API: /api/v1/proyek
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { CreateProyekSchema, ProyekListQuerySchema } from '@/shared/validations/proyek.validation';
import {
  resolveCreateProyekUseCase,
  resolveListProyekUseCase,
} from '@/application/composition/proyek';
import { evaluateProyekAccessPolicy } from '@/application/policies/access-proyek-policy';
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

function parseListQuery(searchParams: URLSearchParams) {
  return ProyekListQuerySchema.safeParse({
    rkKetuaId: searchParams.get('rkKetuaId') || undefined,
    picId: searchParams.get('picId') || undefined,
    search: searchParams.get('search') || undefined,
    status: searchParams.get('status') || undefined,
    page: searchParams.get('page') || undefined,
    limit: searchParams.get('limit') || undefined,
  });
}

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const query = parseListQuery(request.nextUrl.searchParams);
    if (!query.success) {
      throw new ValidationError('Invalid filters', query.error.errors);
    }
    const { rkKetuaId, picId, search, status, page, limit } = query.data;

    // Derive scope domain dari session untuk pembatasan akses list.
    // Selalu kirim scope (fail-closed): session tanpa pegawai → scope
    // role kosong yang di-resolve repo menjadi "tidak melihat apa pun".
    const pegawai = session.user?.pegawai;
    const scope = {
      pegawaiId: pegawai?.id ?? '__no_pegawai__',
      role: pegawai?.role ?? '',
      unitKerjaId: pegawai?.unitKerja?.id ?? null,
    };

    const useCase = resolveListProyekUseCase();
    const result = unwrap(
      await useCase.execute({ filters: { rkKetuaId, picId, status, search, page, limit, scope } }),
    );

    return ok(result.data.map((p) => p.toJSON()), {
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

    const pegawaiId = requirePegawaiId(session);

    const body = await request.json();
    const validation = CreateProyekSchema.safeParse(body);
    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const decision = await evaluateProyekAccessPolicy(prisma, pegawaiId, validation.data.rkKetuaId);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const useCase = resolveCreateProyekUseCase();
    const result = unwrap(await useCase.execute(validation.data));

    // Notifikasi PIC proyek baru — best-effort
    if (result.proyek) {
      const { notifyProyekPicAssigned } = await import('@/application/services/notification-service');
      await notifyProyekPicAssigned({
        picId: validation.data.picId,
        proyekName: result.proyek.name,
        proyekCode: result.proyek.code,
      });
    }

    await invalidatePlanningViews();

    return created(result.proyek?.toJSON());
  });
}
