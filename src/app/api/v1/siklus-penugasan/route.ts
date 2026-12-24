/**
 * Modul: API: /api/v1/siklus-penugasan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import {
  createSiklusSchema,
  listSiklusSchema,
} from '@/shared/validations/siklus-penugasan.validation';
import {
  resolveCreateSiklusPenugasanUseCase,
  resolveListSiklusPenugasanUseCase,
} from '@/application/composition/siklus-penugasan';
import { prisma } from '@/infrastructure/database/prisma/client';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { isKetuaTim } from '@/application/policies/team-membership';
import {
  getAccessibleSiklusTimIds,
} from '@/application/policies/access-siklus-policy';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const sp = request.nextUrl.searchParams;
    const query = listSiklusSchema.safeParse({
      timId: sp.get('timId') || undefined,
      timIds: sp.get('timIds') || undefined,
      jenis: sp.get('jenis') || undefined,
      status: sp.get('status') || undefined,
      periodeKinerjaId: sp.get('periodeKinerjaId') || undefined,
    });
    if (!query.success) {
      throw new ValidationError('Invalid filters', query.error.errors);
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const filters = { ...query.data };

    // Untuk non-admin/HR: batasi tampilan hanya ke tim yang diikuti pegawai.
    if (!isKepalaOrUmum(session)) {
      const requestedTimIds = [
        ...(filters.timId ? [filters.timId] : []),
        ...(filters.timIds ?? []),
      ];

      const accessibleTimIds = await getAccessibleSiklusTimIds(prisma, pegawaiId, requestedTimIds);

      if (requestedTimIds.length > 0) {
        // Bila ada timId yang diminta namun tidak dapat diakses → 403.
        const accessible = new Set(accessibleTimIds);
        const hasForbiddenTim = requestedTimIds.some((timId) => !accessible.has(timId));
        if (hasForbiddenTim) {
          throw new AuthorizationError('Forbidden');
        }
      } else {
        // Tanpa filter tim eksplisit: kembalikan kosong bila pegawai tidak di tim manapun.
        if (accessibleTimIds.length === 0) {
          return ok([], { total: 0 });
        }
        filters.timIds = accessibleTimIds;
      }
    }

    const useCase = resolveListSiklusPenugasanUseCase();
    const result = unwrap(await useCase.execute(filters));

    return ok(result.data.map((s) => s.toJSON()), { total: result.total });
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const body = await request.json();
    const v = createSiklusSchema.safeParse(body);
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    // Hanya ketua tim yang dapat membuat siklus.
    const ketua = await isKetuaTim(prisma, pegawaiId, v.data.timId);
    if (!ketua) throw new AuthorizationError('Hanya ketua tim yang dapat membuat siklus');

    const useCase = resolveCreateSiklusPenugasanUseCase();
    const result = unwrap(await useCase.execute({
      timId: v.data.timId,
      periodeKinerjaId: v.data.periodeKinerjaId,
      jenis: v.data.jenis,
      startDate: new Date(v.data.startDate),
      endDate: new Date(v.data.endDate),
      releaseDeadline: v.data.releaseDeadline ? new Date(v.data.releaseDeadline) : null,
    }));

    return created(result.siklus?.toJSON());
  });
}
