/**
 * API Route: Check Ketua Tim Status
 *
 * Mengecek apakah user yang sedang login adalah Ketua Tim di tim mana pun.
 * Shape respons khusus: `{ isKetuaTim: boolean }` — BUKAN format `{success,data}`.
 * Bila pegawai tidak ada di session, kembalikan `{ isKetuaTim: false }` (200, bukan 401).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { auth } from '@/infrastructure/auth/auth';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { isKetuaOfAnyActiveTim } from '@/application/policies/team-membership';

// GET /api/v1/anggota-tim/check-ketua - Check if user is Ketua Tim
/** GET — Mengecek status ketua tim dari session saat ini. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = session.user?.pegawai?.id;
    if (!pegawaiId) return NextResponse.json({ isKetuaTim: false });

    const isKetua = await isKetuaOfAnyActiveTim(prisma, pegawaiId);
    return NextResponse.json({ isKetuaTim: isKetua });
  });
}
