/**
 * Modul: API: /api/v1/aktivitas
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 * POST tanpa rkAnggotaId membuat aktivitas belum tertaut (M2).
 * Tidak ada raw prisma.<model>.<query> di sini — hanya policy (via prisma client) + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveListAktivitasUseCase,
  resolveCreateAktivitasUseCase,
} from '@/application/composition/aktivitas';
import { resolveKipappKirimService } from '@/application/composition/kipapp';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { AktivitasListQuerySchema, createAktivitasSchema } from '@/shared/validations/aktivitas.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { toAktivitasListItemDto } from './aktivitas-list.dto';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import type { AuthSession } from '@/interface-adapters/http/session';
import {
  evaluateCreateAktivitasAccess,
  resolveCreateAktivitasOwner,
  assertDueDateWithinSiklus,
} from '@/application/policies/access-aktivitas-policy';

function parseListQuery(searchParams: URLSearchParams) {
  return AktivitasListQuerySchema.safeParse({
    rkAnggotaId: searchParams.get('rkAnggotaId') || undefined,
    kegiatanId: searchParams.get('kegiatanId') || undefined,
    pegawaiId: searchParams.get('pegawaiId') || undefined,
    timId: searchParams.get('timId') || undefined,
    siklusId: searchParams.get('siklusId') || undefined,
    status: searchParams.get('status') || undefined,
    statusTautan: searchParams.get('statusTautan') || undefined,
    search: searchParams.get('search') || undefined,
    includeStatusCounts: searchParams.get('includeStatusCounts') || undefined,
    page: searchParams.get('page') || undefined,
    limit: searchParams.get('limit') || undefined,
  });
}

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiSesi = session.user?.pegawai;

    const query = parseListQuery(request.nextUrl.searchParams);
    if (!query.success) {
      throw new ValidationError('Invalid filters', query.error.errors);
    }
    const {
      rkAnggotaId,
      kegiatanId,
      pegawaiId: assignedPegawaiId,
      timId,
      siklusId,
      status,
      statusTautan,
      search,
      includeStatusCounts,
      page,
      limit,
    } = query.data;

    // Scope fail-closed: session tanpa pegawai → placeholder yang tidak menemukan apa pun.
    const scope = {
      pegawaiId: pegawaiSesi?.id ?? '__no_pegawai__',
      role: pegawaiSesi?.role ?? '',
      unitKerjaId: pegawaiSesi?.unitKerja?.id ?? null,
    };

    const useCase = resolveListAktivitasUseCase();
    const result = unwrap(
      await useCase.execute({
        filters: {
          rkAnggotaId,
          kegiatanId,
          pegawaiId: assignedPegawaiId,
          timId,
          siklusId,
          status,
          statusTautan,
          search,
          page,
          limit,
          scope,
        },
        includeStatusCounts,
      }),
    );

    const kipappSummaryMap =
      pegawaiSesi?.id && result.data.length > 0
        ? await resolveKipappKirimService().summarizeForAktivitasList(
            result.data.map((entity) => entity.toJSON().id),
            pegawaiSesi.id,
          )
        : null;

    // Petakan setiap entity ke DTO — shape identik dengan implementasi lama (raw prisma).
    const items = result.data.map((entity) => {
      const props = entity.toJSON();
      return toAktivitasListItemDto({
        id: props.id,
        rkAnggotaId: props.rkAnggotaId,
        pegawaiId: props.pegawaiId ?? null,
        statusTautan: entity.statusTautan,
        kegiatanId: props.kegiatanId ?? null,
        siklusId: props.siklusId ?? null,
        kategoriPekerjaanId: props.kategoriPekerjaanId ?? null,
        code: props.code,
        name: props.name,
        description: props.description ?? null,
        status: props.status,
        origin: props.origin ?? 'TOP_DOWN',
        approvalStatus: props.approvalStatus ?? null,
        tipePeriode: props.tipePeriode ?? 'PERIODIK',
        output: props.output ?? null,
        jumlahTarget: props.jumlahTarget ?? null,
        satuanTarget: props.satuanTarget ?? null,
        buktiUrl: props.buktiUrl ?? null,
        buktiFilePath: props.buktiFilePath ?? null,
        startDate: props.startDate ?? null,
        dueDate: props.dueDate ?? null,
        completedAt: props.completedAt ?? null,
        rentangNilai: props.rentangNilai ?? null,
        dinilaiById: props.dinilaiById ?? null,
        dinilaiAt: props.dinilaiAt ?? null,
        sortOrder: props.sortOrder,
        createdAt: props.createdAt,
        updatedAt: props.updatedAt,
        rkAnggota: props.rkAnggota
          ? {
              id: props.rkAnggota.id,
              code: props.rkAnggota.code,
              name: props.rkAnggota.name,
              proyekId: props.rkAnggota.proyekId ?? '',
              anggota: props.rkAnggota.anggota.map((a) => ({
                pegawaiId: a.pegawaiId,
                pegawai: a.pegawai,
              })),
              proyek: props.rkAnggota.proyek ?? null,
            }
          : null,
        kegiatan: props.kegiatan
          ? {
              id: props.kegiatan.id,
              code: props.kegiatan.code,
              name: props.kegiatan.name,
              proyekId: props.kegiatan.proyekId,
            }
          : null,
        tautanRkSkp: entity.tautanRkSkp,
        kipappDelivery: kipappSummaryMap?.get(props.id),
      });
    });

    return ok(items, {
      total: result.total,
      pagination: buildPaginationMeta({ page, limit, total: result.total }),
      ...(result.statusCounts ? { statusCounts: result.statusCounts } : {}),
    });
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const body = await request.json();
    const v = createAktivitasSchema.safeParse(body);
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    // Pemilik eksplisit (M2 §5.1): default aktor; pegawai lain hanya Kepala/Bagian Umum.
    const ownerPegawaiId = await resolveCreateAktivitasOwner(prisma, pegawaiId, v.data.pegawaiId);

    if (v.data.rkAnggotaId) {
      const decision = await evaluateCreateAktivitasAccess(prisma, pegawaiId, v.data.rkAnggotaId);
      if (!decision.allowed) {
        throw new AuthorizationError(decision.reason || 'Forbidden');
      }

      // Validasi dueDate dalam rentang siklus — helper melempar NotFoundError/ValidationError
      // dengan pesan identik seperti implementasi lama (raw prisma.siklusPenugasan.findFirst).
      if (v.data.siklusId && v.data.dueDate) {
        await assertDueDateWithinSiklus(prisma, v.data.siklusId, v.data.dueDate);
      }
    }

    const useCase = resolveCreateAktivitasUseCase();
    const { startDate, dueDate, pegawaiId: requestedPegawaiId, ...rest } = v.data;
    const result = unwrap(await useCase.execute({
      ...rest,
      // Aktivitas tertaut menyimpan pegawaiId hanya bila dikirim eksplisit (tidak dipakai otorisasi).
      pegawaiId: rest.rkAnggotaId && !requestedPegawaiId ? null : ownerPegawaiId,
      startDate: startDate ? new Date(startDate) : undefined,
      dueDate: dueDate ? new Date(dueDate) : undefined,
    }));

    await invalidatePlanningViews();

    // `statusTautan` aditif (M2), sama seperti GET detail.
    return created(result.aktivitas && { ...result.aktivitas.toJSON(), statusTautan: result.aktivitas.statusTautan });
  });
}
