/**
 * API Route: Tim Anggota
 *
 * Handles listing and adding anggota (members) to a tim.
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveAddAnggotaTimUseCase, resolveAnggotaTimRepository } from '@/application/composition/tim';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { AddAnggotaTimSchema, AnggotaTimListQuerySchema } from '@/shared/validations/tim.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { canReadTim } from '@/application/policies/access-tim-policy';
import { prisma } from '@/infrastructure/database/prisma/client';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { unwrap } from '@/interface-adapters/http/unwrap';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/tim/:id/anggota - List anggota tim with pegawai details
// `?riwayat=true` (issue #52) mengembalikan riwayat anggota yang sudah
// keluar, bukan anggota aktif — scope baca sama dengan anggota aktif
// (canReadTim), supaya riwayat tidak terlihat di luar pihak yang boleh
// melihat tim itu.
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    // Roster mengikuti scope baca tim; di luar scope → 404.
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId || !(await canReadTim(prisma, pegawaiId, id))) {
      throw new NotFoundError('Tim not found');
    }

    const query = AnggotaTimListQuerySchema.safeParse({
      riwayat: request.nextUrl.searchParams.get('riwayat') ?? undefined,
    });
    if (!query.success) {
      throw new ValidationError('Invalid filters', query.error.errors);
    }

    const repository = resolveAnggotaTimRepository();
    const data = query.data.riwayat
      ? await repository.listHistoryByTimWithPegawai(id)
      : await repository.listByTimWithPegawai(id);
    return ok(data, { total: data.length });
  });
}

// POST /api/v1/tim/:id/anggota - Add anggota to tim
/** POST — Membuat resource. Hanya Kepala dan UMUM yang diizinkan menambah anggota tim. */
export async function POST(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session || !session.user?.pegawai) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: timId } = await params;

    // Gate: hanya KEPALA dan UMUM yang boleh mengelola komposisi tim
    if (!isKepalaOrUmum(session)) {
      throw new AuthorizationError(
        'Forbidden: Hanya Kepala atau Bagian Umum yang dapat menambah anggota tim',
      );
    }
    // Tim terhapus/tidak ada → 404 (sama dengan GET); penulisan di repository
    // tetap menolak untuk balapan dengan hapus tim (issue #58).
    const timAktif = await prisma.tim.findFirst({ where: { id: timId, deletedAt: null }, select: { id: true } });
    if (!timAktif) {
      throw new NotFoundError('Tim not found');
    }
    const body = await request.json();
    const validation = AddAnggotaTimSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const useCase = resolveAddAnggotaTimUseCase();
    const result = unwrap(await useCase.execute({
      timId,
      ...validation.data,
    }));


    return created(result.anggotaTim?.toJSON());
  });
}
