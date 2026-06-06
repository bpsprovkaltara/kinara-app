/**
 * Modul: API: /api/v1/cron/penugasan/auto-assess
 * Tanggung jawab: Cron recovery — jalankan auto-assessment untuk siklus DITUTUP
 *   yang masih memiliki aktivitas non-DONE. Berguna jika cron close-cycles
 *   berjalan sebelum fitur auto-assessment aktif.
 *
 * Keamanan: header `x-cron-secret` wajib cocok dengan env CRON_SECRET.
 * Query param: `siklusId` (opsional) — jika kosong, proses semua siklus DITUTUP
 *   dalam 7 hari terakhir yang masih punya aktivitas non-DONE.
 *
 * Lock key: 91_007
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { withCronAdvisoryLock } from '@/shared/utils/cron-advisory-lock';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { AutoAssessSiklusAktivitasUseCase } from '@/core/use-cases/aktivitas/AutoAssessSiklusAktivitas';

/** POST — Jalankan auto-assessment recovery cron. */
export async function POST(request: NextRequest) {
  try {
    const secret = request.headers.get('x-cron-secret');
    if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const sp = request.nextUrl.searchParams;
    const siklusId = sp.get('siklusId') || null;

    const locked = await withCronAdvisoryLock(prisma, 91_007, async () => {
      const aktivitasRepo = new PrismaAktivitasRepository(prisma);
      const useCase = new AutoAssessSiklusAktivitasUseCase(aktivitasRepo);
      const now = new Date();

      // Jika siklusId eksplisit diberikan, proses hanya siklus itu
      if (siklusId) {
        const result = await useCase.execute(siklusId, now);
        return { success: true, processed: 1, totalAssessed: result.assessed, detail: [result] };
      }

      // Fallback: cari siklus DITUTUP dalam 7 hari terakhir
      const cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const closedSiklus = await prisma.siklusPenugasan.findMany({
        where: {
          status: 'DITUTUP',
          deletedAt: null,
          updatedAt: { gte: cutoff },
        },
        select: { id: true, updatedAt: true },
      });

      let totalAssessed = 0;
      const detail: Array<{ siklusId: string; assessed: number; total: number }> = [];

      for (const s of closedSiklus) {
        const result = await useCase.execute(s.id, now);
        if (result.assessed > 0) {
          totalAssessed += result.assessed;
          detail.push({ siklusId: s.id, ...result });
        }
      }

      return {
        success: true,
        processed: closedSiklus.length,
        totalAssessed,
        detail,
      };
    });

    if (!locked.acquired) {
      return NextResponse.json({ error: 'Cron job already running' }, { status: 409 });
    }
    return NextResponse.json(locked.result);
  } catch (error) {
    console.error('Auto-assess cron error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
