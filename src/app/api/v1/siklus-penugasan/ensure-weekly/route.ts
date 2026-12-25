/**
 * Modul: API: /api/v1/siklus-penugasan/ensure-weekly
 * Tanggung jawab: Pastikan siklus mingguan tim untuk minggu ini/depan (kalender
 *   WITA) ada dan sudah dirilis, lalu kembalikan siklusnya. Dipanggil form
 *   delegasi sehingga ketua tim tidak perlu membuat atau merilis siklus sendiri.
 *   Cadangan untuk cron open-cycles/close-cycles. Hanya ketua tim terkait.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveEnsureWeeklySiklusUseCase } from '@/application/composition/siklus-penugasan';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { isKetuaTim } from '@/application/policies/team-membership';
import { ensureWeeklySiklusSchema } from '@/shared/validations/siklus-penugasan.validation';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

/** POST — Pastikan siklus mingguan ada dan dirilis. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const v = ensureWeeklySiklusSchema.safeParse(body);
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    const ketua = await isKetuaTim(prisma, pegawaiId, v.data.timId);
    if (!ketua) throw new AuthorizationError('Hanya ketua tim yang dapat menyiapkan siklus');

    const result = unwrap(
      await resolveEnsureWeeklySiklusUseCase().execute({
        timId: v.data.timId,
        minggu: v.data.minggu,
      }),
    );
    await invalidatePlanningViews();

    return ok({
      ...result.siklus.toJSON(),
      created: result.created,
      closedCount: result.closedCount,
    });
  });
}
