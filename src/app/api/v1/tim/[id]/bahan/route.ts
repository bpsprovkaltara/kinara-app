/**
 * Modul: API: /api/v1/tim/[id]/bahan
 * Tanggung jawab: Route handler REST; auth + otorisasi keanggotaan tim + validasi Zod.
 *   - GET: daftar bahan yang terlampir ke tim (semua anggota dapat akses).
 *   - POST: lampirkan bahan ke tim (semua anggota aktif dapat melampirkan).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { AttachBahanSchema } from '@/shared/validations/bahan.validation';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateTimBahanAccessPolicy } from '@/application/policies/access-tim-bahan-policy';

type Params = { params: Promise<{ id: string }> };

/** GET — Daftar bahan terlampir pada tim. */
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: timId } = await params;
    const data = await resolveBahanRepository().listByTim(timId);
    return NextResponse.json({ success: true, data, total: data.length });
  } catch (error) {
    console.error('List tim bahan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** POST — Lampirkan bahan ke tim (semua anggota aktif diizinkan). */
export async function POST(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: timId } = await params;
    const decision = await evaluateTimBahanAccessPolicy(prisma, pegawaiId, timId);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const v = AttachBahanSchema.safeParse(await request.json());
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const link = await resolveBahanRepository().attachToTim(timId, {
      ...v.data,
      addedById: session.user?.id,
    });
    return NextResponse.json({ success: true, data: link }, { status: 201 });
  } catch (error) {
    console.error('Attach tim bahan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
