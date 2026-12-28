/**
 * Modul: API: /api/v1/rk-anggota
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 * Tidak ada raw prisma.<model>.<query> di sini — hanya policy (via prisma client) + use case.
 */

import { after, NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveCreateRKAnggotaUseCase,
  resolveListRKAnggotaUseCase,
} from '@/application/composition/rk-anggota';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import {
  CreateRKAnggotaSchema,
  RKAnggotaListQuerySchema,
} from '@/shared/validations/rk-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { evaluateRKAnggotaCreateAccess } from '@/application/policies/access-rk-anggota-policy';
import { toRKAnggotaListItemDto } from './rk-anggota-list.dto';
import type { AuthSession } from '@/interface-adapters/http/session';
import { resolveAssignmentPushNotifier } from '@/application/composition/assignment-push';
import { sendWhatsappMessages } from '@/application/composition/whatsapp-message';

function parseListQuery(searchParams: URLSearchParams) {
  return RKAnggotaListQuerySchema.safeParse({
    proyekId: searchParams.get('proyekId') || undefined,
    pegawaiId: searchParams.get('pegawaiId') || undefined,
    timId: searchParams.get('timId') || undefined,
    search: searchParams.get('search') || undefined,
    status: searchParams.get('status') || undefined,
    page: searchParams.get('page') || undefined,
    limit: searchParams.get('limit') || undefined,
  });
}

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const query = parseListQuery(request.nextUrl.searchParams);
    if (!query.success) {
      throw new ValidationError('Invalid filters', query.error.errors);
    }
    const { proyekId, pegawaiId: anggotaPegawaiId, timId, search, status, page, limit } = query.data;

    // Derive scope domain dari session untuk pembatasan akses list.
    // Fail-closed: session tanpa pegawai → scope yang tidak menemukan apa pun.
    const pegawai = session.user?.pegawai;
    const scope = {
      pegawaiId: pegawai?.id ?? '__no_pegawai__',
      role: pegawai?.role ?? '',
      unitKerjaId: pegawai?.unitKerja?.id ?? null,
    };

    const useCase = resolveListRKAnggotaUseCase();
    const result = unwrap(
      await useCase.execute({
        filters: {
          proyekId,
          anggotaPegawaiId,
          timId,
          search,
          status,
          page,
          limit,
          scope,
        },
      }),
    );

    // Gunakan toRKAnggotaListItemDto agar shape FE terjaga (termasuk jabatan).
    // Entity sudah membawa jabatan dari repo; cast aman karena repo selalu mengisi pegawai.
    const items = result.data.map((entity) => {
      const props = entity.toJSON();
      return toRKAnggotaListItemDto({
        id: props.id,
        proyekId: props.proyekId,
        code: props.code,
        name: props.name,
        description: props.description ?? null,
        status: props.status,
        sortOrder: props.sortOrder,
        createdAt: props.createdAt,
        updatedAt: props.updatedAt,
        anggota: (props.anggota ?? []).map((a) => ({
          id: a.id,
          pegawaiId: a.pegawaiId,
          pegawai: {
            id: a.pegawai?.id ?? '',
            namaLengkap: a.pegawai?.namaLengkap ?? '',
            nip: a.pegawai?.nip ?? '',
            jabatan: a.pegawai?.jabatan ?? '',
          },
        })),
      });
    });

    return ok(items, {
      total: result.total,
      pagination: buildPaginationMeta({ page, limit, total: result.total }),
    });
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Ambil pegawaiId dari session — fail-closed ke placeholder
    const pegawai = (session as AuthSession).user?.pegawai;
    const currentPegawaiId = (typeof pegawai?.id === 'string' && pegawai.id.length > 0)
      ? pegawai.id
      : null;

    if (!currentPegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    // Role dari session — tidak perlu raw prisma.pegawai.findUnique
    const isAdmin = isKepalaOrUmum(session as AuthSession);

    const body = await request.json();
    const validation = CreateRKAnggotaSchema.safeParse(body);
    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const { proyekId, pegawaiIds } = validation.data;

    // Evaluasi akses create via policy (mengandung prisma untuk cek proyek + ketua)
    const decision = await evaluateRKAnggotaCreateAccess(prisma, {
      pegawaiId: currentPegawaiId,
      proyekId,
      pegawaiIds,
      isAdmin,
    });

    if (!decision.ok) {
      if (decision.kind === 'not_found') {
        throw new NotFoundError(decision.reason);
      }
      throw new AuthorizationError(decision.reason);
    }

    const useCase = resolveCreateRKAnggotaUseCase();
    const result = unwrap(await useCase.execute(validation.data));

    await invalidatePlanningViews();

    if (result.addedPegawaiIds.length > 0) {
      after(async () => {
        await resolveAssignmentPushNotifier().notify([{
          rkAnggotaId: result.rkAnggota.id,
          pegawaiIds: result.addedPegawaiIds,
        }]);
        // Setelah push: token mati sudah dibersihkan, jadi pemiliknya beralih ke WhatsApp.
        await sendWhatsappMessages();
      });
    }

    return created(result.rkAnggota?.toJSON());
  });
}
