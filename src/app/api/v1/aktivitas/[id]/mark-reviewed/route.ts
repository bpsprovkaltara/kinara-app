/**
 * Modul: API: /api/v1/aktivitas/[id]/mark-reviewed
 * Tanggung jawab: Ketua tim menandai aktivitas sudah dilihat/direview (REVIEW → REVIEWED)
 *   tanpa langsung memberikan skor. Aktivitas REVIEWED mendapat skor tertinggi
 *   dalam auto-assessment saat siklus ditutup.
 *
 * Otorisasi: hanya ketua tim yang mengampu aktivitas ini.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { MarkAktivitasAsReviewedUseCase } from '@/core/use-cases/aktivitas/MarkAktivitasAsReviewed';
import { canAccessAktivitas, getPegawaiIdFromSession } from '@/shared/utils/check-authorization';

/** POST — Tandai aktivitas sudah direview oleh ketua tim. */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;
    const access = await canAccessAktivitas(prisma, pegawaiId, id);
    if (!access.isKetua) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const useCase = new MarkAktivitasAsReviewedUseCase(
      new PrismaAktivitasRepository(prisma),
    );
    const result = await useCase.execute(id);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    return NextResponse.json({ success: true, data: result.aktivitas?.toJSON() });
  } catch (error) {
    console.error('Mark reviewed error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
