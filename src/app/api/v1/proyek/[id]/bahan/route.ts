/**
 * Modul: API: /api/v1/proyek/[id]/bahan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { loadVisibleBahan } from '@/interface-adapters/http/load-visible-bahan';
import { AttachBahanSchema } from '@/shared/validations/bahan.validation';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { canReadProyek, evaluateProyekEditAccessPolicy } from '@/application/policies/access-proyek-policy';
import { getPegawaiIdFromSession, type AuthSession } from '@/interface-adapters/http/session';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

type Params = { params: Promise<{ id: string }> };

/** GET — Daftar/filter resource. */
export async function GET(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: proyekId } = await params;
    // Scope sama dengan GET /proyek/:id; di luar scope → 404. Session tanpa pegawai fail-closed.
    const pegawai = session.user?.pegawai;
    const scope = { pegawaiId: pegawai?.id ?? '__no_pegawai__', role: pegawai?.role ?? '', unitKerjaId: pegawai?.unitKerja?.id ?? null };
    if (!(await canReadProyek(prisma, scope, proyekId))) throw new NotFoundError('Proyek not found');
    const data = await resolveBahanRepository().listByProyek(proyekId, scope.pegawaiId);
    return ok(data, { total: data.length });
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: proyekId } = await params;
    const decision = await evaluateProyekEditAccessPolicy(prisma, pegawaiId, proyekId);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const v = AttachBahanSchema.safeParse(await request.json());
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    await loadVisibleBahan(v.data.bahanId, pegawaiId);
    const link = await resolveBahanRepository().attachToProyek(proyekId, {
      ...v.data,
      addedById: session.user?.id,
    });
    return created(link);
  });
}
