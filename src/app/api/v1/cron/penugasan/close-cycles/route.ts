/**
 * Modul: API: /api/v1/cron/penugasan/close-cycles
 * Tanggung jawab: Endpoint cron — tutup siklus DIRILIS/BERJALAN yang endDate-nya sudah lewat.
 *
 * Keamanan: header `x-cron-secret` wajib cocok dengan env CRON_SECRET.
 * Query param: `jenis` (MINGGUAN|BULANAN) — opsional; tanpa param = proses semua jenis.
 *
 * Idempoten: siklus yang sudah DITUTUP tidak diproses ulang.
 * Dijadwalkan: setiap hari (misalnya Minggu dini hari untuk siklus MINGGUAN,
 *   tanggal 1 tiap bulan untuk siklus BULANAN).
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveCloseDueCyclesForActiveTimsUseCase } from '@/application/composition/siklus-penugasan';
import { prisma } from '@/infrastructure/database/prisma/client';
import { withCronAdvisoryLock } from '@/shared/utils/cron-advisory-lock';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';

/** POST — Jalankan close-cycles cron. */
export async function POST(request: NextRequest) {
  try {
    // Verifikasi cron secret sebelum menjalankan proses
    if (!isValidCronSecret(request.headers.get('x-cron-secret'))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Opsional: filter berdasarkan jenis siklus via query param
    const sp = request.nextUrl.searchParams;
    const jenis = sp.get('jenis');
    const jenisFilter =
      jenis === 'MINGGUAN' ? 'MINGGUAN' : jenis === 'BULANAN' ? 'BULANAN' : undefined;

    const lockKey =
      jenisFilter === 'MINGGUAN' ? 91_004 : jenisFilter === 'BULANAN' ? 91_005 : 91_006;
    const locked = await withCronAdvisoryLock(prisma, lockKey, async () => {
      const useCase = resolveCloseDueCyclesForActiveTimsUseCase();
      return useCase.execute(new Date(), jenisFilter);
    });
    if (!locked.acquired) {
      return NextResponse.json({ error: 'Cron job already running' }, { status: 409 });
    }
    return NextResponse.json(locked.result);
  } catch (error) {
    console.error('Close cycles cron error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
