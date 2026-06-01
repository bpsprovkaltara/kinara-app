/**
 * Modul: API: /api/v1/kegiatan/[id]/bahan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { AttachBahanSchema } from '@/shared/validations/bahan.validation';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateKegiatanAccessPolicy } from '@/application/policies/access-kegiatan-policy';

type Params = { params: Promise<{ id: string }> };

/** GET — Daftar/filter resource. */
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: kegiatanId } = await params;
    const data = await resolveBahanRepository().listByKegiatan(kegiatanId);
    return NextResponse.json({ success: true, data, total: data.length });
  } catch (error) {
    console.error('List kegiatan bahan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: kegiatanId } = await params;
    const kegiatan = await prisma.kegiatan.findFirst({
      where: { id: kegiatanId, deletedAt: null },
      select: { proyekId: true },
    });
    if (!kegiatan) return NextResponse.json({ error: 'Kegiatan not found' }, { status: 404 });

    const decision = await evaluateKegiatanAccessPolicy(prisma, pegawaiId, kegiatan.proyekId);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const v = AttachBahanSchema.safeParse(await request.json());
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const link = await resolveBahanRepository().attachToKegiatan(kegiatanId, {
      ...v.data,
      addedById: session.user?.id,
    });
    return NextResponse.json({ success: true, data: link }, { status: 201 });
  } catch (error) {
    console.error('Attach kegiatan bahan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
