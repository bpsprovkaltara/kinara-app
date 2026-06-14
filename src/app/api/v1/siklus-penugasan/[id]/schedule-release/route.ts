/**
 * Modul: API: /api/v1/siklus-penugasan/[id]/schedule-release
 * Tanggung jawab: Route handler REST; ketua tim menjadwalkan rilis siklus pada waktu tertentu.
 *
 * Aturan bisnis:
 *   - Siklus harus berstatus DRAFT.
 *   - `scheduledReleaseAt` harus di masa depan (validasi di entity).
 *   - Hanya ketua tim yang dapat menjadwalkan.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveSiklusPenugasanRepository } from '@/application/composition/siklus-penugasan';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { scheduleReleaseSchema } from '@/shared/validations/siklus-penugasan.validation';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { isKetuaTim } from '@/application/policies/team-membership';

/** POST — Jadwalkan rilis siklus. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    // 1. Auth check
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;

    // 2. Validasi input
    const body = await request.json().catch(() => ({}));
    const parsed = scheduleReleaseSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError('Validation failed', parsed.error.issues);
    }

    // 3. Cek akses & keberadaan siklus
    const siklusRow = await prisma.siklusPenugasan.findUnique({
      where: { id },
      select: { timId: true },
    });
    if (!siklusRow) throw new NotFoundError('Siklus tidak ditemukan');

    const ketua = await isKetuaTim(prisma, pegawaiId, siklusRow.timId);
    if (!ketua) throw new AuthorizationError('Forbidden');

    // 4. Eksekusi via repository (entity.scheduleRelease)
    const repo = resolveSiklusPenugasanRepository();
    const siklus = await repo.findById(id);
    if (!siklus) throw new NotFoundError('Siklus tidak ditemukan');

    const scheduledAt = new Date(parsed.data.scheduledReleaseAt);
    let updated;
    try {
      updated = siklus.scheduleRelease(scheduledAt);
    } catch (error) {
      // Entity melempar Error biasa untuk pelanggaran aturan bisnis — tetap 400
      if (error instanceof Error) throw new ValidationError(error.message);
      throw error;
    }
    const saved = await repo.save(updated);

    await invalidatePlanningViews();

    // 5. Map response
    return ok(saved.toJSON());
  });
}
