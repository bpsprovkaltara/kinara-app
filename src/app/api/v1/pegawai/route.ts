/**
 * API Route: Pegawai
 *
 * Handles list and create operations for Pegawai.
 * Authorization: canAccessPegawai (semua role) untuk GET; Kepala/Bagian Umum untuk POST.
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveListPegawaiUseCase } from '@/application/composition/pegawai';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { createPegawaiSchema, pegawaiFilterSchema } from '@/shared/validations/pegawai.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { toPegawaiListItemDto } from './pegawai-list.dto';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { assertCanManageRoles, isKepalaOrUmum, canAccessPegawai } from '@/application/policies/role-policy';
import { isMenaraReadOnly } from '@/shared/config/menara-feature';
import { resolveCreatePegawaiUseCase } from '@/application/composition/pegawai';
import { created } from '@/interface-adapters/http/api-response';
import { invalidateDashboardAndSearch } from '@/infrastructure/cache/api-cache-invalidation';

// GET /api/v1/pegawai - List pegawai with pagination
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!canAccessPegawai(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const searchParams = request.nextUrl.searchParams;
    const filterInput = {
      unitKerjaId: searchParams.get('unitKerjaId') || undefined,
      status: searchParams.get('status') || undefined,
      jenisJabatan: searchParams.get('jenisJabatan') || undefined,
      search: searchParams.get('search') || undefined,
      page: searchParams.get('page') || undefined,
      limit: searchParams.get('limit') || undefined,
    };

    const validation = pegawaiFilterSchema.safeParse(filterInput);
    if (!validation.success) {
      throw new ValidationError('Invalid filters', validation.error.errors);
    }

    const { unitKerjaId, status, jenisJabatan, search, page, limit } = validation.data;

    // Derive scope domain dari session — fail-closed: session tanpa pegawai → scope
    // yang tidak menemukan apa pun (placeholder UUID tidak ada di DB).
    const pegawai = session.user?.pegawai;
    const scope = {
      pegawaiId: pegawai?.id ?? '__no_pegawai__',
      role: pegawai?.role ?? '',
      unitKerjaId: pegawai?.unitKerja?.id ?? null,
    };

    const useCase = resolveListPegawaiUseCase();
    const result = unwrap(
      await useCase.execute({
        filters: { unitKerjaId, status, jenisJabatan, search, page, limit, scope },
      }),
    );

    // Map entity → DTO agar shape JSON identik dengan versi lama (null→undefined).
    // Entity PegawaiProps menyimpan optional fields sebagai undefined; DTO row
    // mengharapkan null — konversi dilakukan di sini sebelum masuk toPegawaiListItemDto.
    const items = result.data.map((entity) => {
      const props = entity.toJSON();
      return toPegawaiListItemDto({
        id: props.id,
        userId: props.userId,
        unitKerjaId: props.unitKerjaId,
        role: props.role,
        nip: props.nip,
        nipBps: props.nipBps ?? null,
        namaLengkap: props.namaLengkap,
        email: props.email,
        nomorHp: props.nomorHp ?? null,
        jabatan: props.jabatan,
        jenisJabatan: props.jenisJabatan,
        golongan: props.golongan,
        eselon: props.eselon ?? null,
        atasanId: props.atasanId ?? null,
        tanggalMasuk: props.tanggalMasuk,
        status: props.status,
        foto: props.foto ?? null,
        createdAt: props.createdAt,
        updatedAt: props.updatedAt,
        unitKerja: props.unitKerja ?? { id: '', name: '', code: '' },
        user: props.user
          ? { id: props.user.id, email: props.user.email, name: props.user.name ?? null, isActive: props.user.isActive ?? false }
          : { id: '', email: '', name: null, isActive: false },
        atasan: props.atasan ?? null,
      });
    });

    return ok(items, {
      total: result.total,
      pagination: buildPaginationMeta({ page, limit, total: result.total }),
    });
  });
}

// POST /api/v1/pegawai - Create new pegawai with user account
/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isKepalaOrUmum(session)) {
      throw new AuthorizationError('Forbidden');
    }

    if (isMenaraReadOnly()) throw new AuthorizationError('Data pegawai dikelola melalui Menara');
    const validation = createPegawaiSchema.safeParse(await request.json());
    if (!validation.success) throw new ValidationError('Validation failed', validation.error.errors);
    assertCanManageRoles(session, validation.data.role);
    const result = unwrap(await resolveCreatePegawaiUseCase().execute(validation.data));
    await invalidateDashboardAndSearch();
    return created(result.pegawai?.toJSON());
  });
}
