/**
 * API Route: Tim Anggota
 *
 * Handles listing and adding anggota (members) to a tim.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveAddAnggotaTimUseCase } from '@/application/composition/tim';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { AddAnggotaTimSchema } from '@/shared/validations/tim.validation';
import { auth } from '@/infrastructure/auth/auth';
import { hasAdminRole } from '@/shared/utils/has-admin-role';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/tim/:id/anggota - List anggota tim with pegawai details
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const data = await prisma.anggotaTim.findMany({
      where: {
        timId: id,
        deletedAt: null,
        pegawai: {
          status: 'AKTIF'
        }
      },
      include: {
        pegawai: {
          select: {
            id: true,
            nip: true,
            namaLengkap: true,
            jabatan: true,
          },
        },
      },
      orderBy: [{ isKetua: 'desc' }, { createdAt: 'asc' }],
    });

    return ok(data, { total: data.length });
  });
}

// POST /api/v1/tim/:id/anggota - Add anggota to tim
/** POST — Membuat resource. Hanya PPK dan ADMIN_HR yang diizinkan menambah anggota tim. */
export async function POST(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session || !session.user?.pegawai) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: timId } = await params;

    // Gate: hanya PPK dan ADMIN_HR yang boleh mengelola komposisi tim
    if (!hasAdminRole(session)) {
      throw new AuthorizationError(
        'Forbidden: Hanya PPK atau ADMIN_HR yang dapat menambah anggota tim',
      );
    }
    const body = await request.json();
    const validation = AddAnggotaTimSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const useCase = resolveAddAnggotaTimUseCase();
    const result = await useCase.execute({
      timId,
      ...validation.data,
    });

    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal menambah anggota tim');
    }

    return created(result.anggotaTim?.toJSON());
  });
}
