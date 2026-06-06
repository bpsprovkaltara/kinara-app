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
import { PrismaSiklusPenugasanRepository } from '@/infrastructure/database/repositories/PrismaSiklusPenugasanRepository';
import { scheduleReleaseSchema } from '@/shared/validations/siklus-penugasan.validation';
import { getPegawaiIdFromSession, isKetuaTim } from '@/shared/utils/check-authorization';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';

/** POST — Jadwalkan rilis siklus. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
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
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.issues },
        { status: 400 },
      );
    }

    // 3. Cek akses & keberadaan siklus
    const siklusRow = await prisma.siklusPenugasan.findUnique({
      where: { id },
      select: { timId: true },
    });
    if (!siklusRow) return NextResponse.json({ error: 'Siklus tidak ditemukan' }, { status: 404 });

    const ketua = await isKetuaTim(prisma, pegawaiId, siklusRow.timId);
    if (!ketua) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    // 4. Eksekusi via repository (entity.scheduleRelease)
    const repo = new PrismaSiklusPenugasanRepository(prisma);
    const siklus = await repo.findById(id);
    if (!siklus) return NextResponse.json({ error: 'Siklus tidak ditemukan' }, { status: 404 });

    const scheduledAt = new Date(parsed.data.scheduledReleaseAt);
    const updated = siklus.scheduleRelease(scheduledAt);
    const saved = await repo.save(updated);

    await invalidatePlanningViews();

    // 5. Map response
    return NextResponse.json({ success: true, data: saved.toJSON() });
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Schedule release error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
