/**
 * Modul: API: /api/v1/aktivitas/bulk
 * Tanggung jawab: Endpoint POST untuk membuat banyak aktivitas sekaligus (delegasi ketua ke anggota).
 * Hanya ketua tim atau pemilik RK Anggota yang berwenang per rkAnggotaId unik.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { bulkDelegasiSchema } from '@/shared/validations/aktivitas.validation';
import { auth } from '@/infrastructure/auth/auth';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { isAdminOrHR } from '@/application/policies/role-policy';
import type { AuthSession } from '@/interface-adapters/http/session';

type TxClient = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];
type BulkDelegasiTask = (typeof bulkDelegasiSchema)['_output']['tasks'][number];

type RequesterContext = {
  pegawaiId: string;
  isAdmin: boolean;
};

class BulkDelegasiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

const aktivitasInclude = {
  rkAnggota: {
    include: {
      anggota: {
        include: {
          pegawai: { select: { id: true, namaLengkap: true, nip: true } },
        },
      },
    },
  },
  kegiatan: {
    select: { id: true, code: true, name: true, proyekId: true },
  },
} as const;

async function generateNextAktivitasCode(
  tx: TxClient,
  rkAnggotaId: string,
  kegiatanId?: string | null,
): Promise<string> {
  const [row] = kegiatanId
    ? await tx.$queryRaw<Array<{ max_number: number | null }>>`
        SELECT MAX((substring(code FROM '^AKT-([0-9]+)$'))::int) AS max_number
        FROM aktivitas
        WHERE rk_anggota_id = ${rkAnggotaId}
          AND kegiatan_id = ${kegiatanId}
          AND deleted_at IS NULL
          AND code ~ '^AKT-[0-9]+$'
      `
    : await tx.$queryRaw<Array<{ max_number: number | null }>>`
        SELECT MAX((substring(code FROM '^AKT-([0-9]+)$'))::int) AS max_number
        FROM aktivitas
        WHERE rk_anggota_id = ${rkAnggotaId}
          AND kegiatan_id IS NULL
          AND deleted_at IS NULL
          AND code ~ '^AKT-[0-9]+$'
      `;
  return `AKT-${((row?.max_number ?? 0) + 1).toString().padStart(2, '0')}`;
}

async function generateNextRKAnggotaCode(tx: TxClient, proyekId: string): Promise<string> {
  const [row] = await tx.$queryRaw<Array<{ max_number: number | null }>>`
    SELECT MAX((substring(code FROM '^RKA-([0-9]+)$'))::int) AS max_number
    FROM rk_anggota
    WHERE proyek_id = ${proyekId}
      AND deleted_at IS NULL
      AND code ~ '^RKA-[0-9]+$'
  `;
  return `RKA-${((row?.max_number ?? 0) + 1).toString().padStart(2, '0')}`;
}

async function assertRequesterCanUseRKAnggota(
  tx: TxClient,
  requester: RequesterContext,
  rkAnggotaId: string,
  kegiatanId?: string | null,
  pegawaiId?: string,
) {
  const rkAnggota = await tx.rKAnggota.findFirst({
    where: { id: rkAnggotaId, deletedAt: null },
    select: {
      proyekId: true,
      anggota: {
        where: { deletedAt: null },
        select: { pegawaiId: true },
      },
      proyek: {
        select: {
          rkKetua: {
            select: {
              tim: {
                select: {
                  anggota: {
                    where: { deletedAt: null },
                    select: { pegawaiId: true, isKetua: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!rkAnggota) {
    throw new BulkDelegasiError('RK Anggota not found', 404);
  }

  if (pegawaiId && !rkAnggota.anggota.some((anggota) => anggota.pegawaiId === pegawaiId)) {
    throw new BulkDelegasiError('Pegawai tidak terhubung ke RK Anggota yang dipilih', 400);
  }

  if (kegiatanId) {
    const kegiatan = await tx.kegiatan.findFirst({
      where: { id: kegiatanId, deletedAt: null },
      select: { proyekId: true },
    });
    if (!kegiatan || kegiatan.proyekId !== rkAnggota.proyekId) {
      throw new BulkDelegasiError(
        'Kegiatan harus berada di proyek yang sama dengan RK Anggota',
        400,
      );
    }
  }

  if (requester.isAdmin) return;

  const isOwner = rkAnggota.anggota.some((anggota) => anggota.pegawaiId === requester.pegawaiId);
  const isKetua = rkAnggota.proyek.rkKetua.tim.anggota.some(
    (anggota) => anggota.pegawaiId === requester.pegawaiId && anggota.isKetua,
  );
  if (!isOwner && !isKetua) {
    throw new BulkDelegasiError('Forbidden', 403);
  }
}

async function resolveRKAnggotaForPegawai(
  tx: TxClient,
  requester: RequesterContext,
  task: BulkDelegasiTask,
): Promise<string> {
  if (!task.kegiatanId) {
    throw new BulkDelegasiError('kegiatanId wajib diisi saat target menggunakan pegawaiId', 400);
  }
  if (!task.pegawaiId) {
    throw new BulkDelegasiError('pegawaiId wajib diisi saat target tidak memakai RK Anggota', 400);
  }
  const targetPegawaiId = task.pegawaiId;

  const kegiatan = await tx.kegiatan.findFirst({
    where: { id: task.kegiatanId, deletedAt: null },
    select: {
      id: true,
      code: true,
      proyekId: true,
      proyek: {
        select: {
          name: true,
          rkKetua: { select: { timId: true } },
        },
      },
    },
  });
  if (!kegiatan) {
    throw new BulkDelegasiError('Kegiatan not found', 404);
  }

  const requesterMembership = await tx.anggotaTim.findFirst({
    where: {
      timId: kegiatan.proyek.rkKetua.timId,
      pegawaiId: requester.pegawaiId,
      deletedAt: null,
      ...(requester.isAdmin ? {} : { isKetua: true }),
    },
    select: { id: true },
  });
  if (!requester.isAdmin && !requesterMembership) {
    throw new BulkDelegasiError(
      'Forbidden: hanya ketua tim kegiatan yang boleh membuat RK Anggota otomatis',
      403,
    );
  }

  const targetMembership = await tx.anggotaTim.findFirst({
    where: {
      timId: kegiatan.proyek.rkKetua.timId,
      pegawaiId: targetPegawaiId,
      deletedAt: null,
      pegawai: { status: 'AKTIF' },
    },
    select: {
      pegawai: { select: { id: true, namaLengkap: true } },
    },
  });
  if (!targetMembership) {
    throw new BulkDelegasiError('Pegawai tujuan harus anggota aktif pada tim kegiatan', 403);
  }

  const existing = await tx.rKAnggota.findMany({
    where: {
      proyekId: kegiatan.proyekId,
      deletedAt: null,
      anggota: { some: { pegawaiId: targetPegawaiId, deletedAt: null } },
    },
    select: { id: true },
    take: 2,
  });
  if (existing.length > 1) {
    throw new BulkDelegasiError(
      'Pegawai tujuan memiliki lebih dari satu RK Anggota aktif pada proyek ini',
      409,
    );
  }
  if (existing.length === 1) {
    return existing[0].id;
  }

  const code = await generateNextRKAnggotaCode(tx, kegiatan.proyekId);
  const rkAnggota = await tx.rKAnggota.create({
    data: {
      proyekId: kegiatan.proyekId,
      code,
      name: `RK ${targetMembership.pegawai.namaLengkap} - ${kegiatan.proyek.name}`,
      description: `Dibuat otomatis dari penugasan massal kegiatan ${kegiatan.code}.`,
      status: 'DRAFT',
      anggota: { create: { pegawaiId: targetMembership.pegawai.id } },
    },
    select: { id: true },
  });
  return rkAnggota.id;
}

async function resolveTaskTargets(
  tx: TxClient,
  tasks: BulkDelegasiTask[],
  requester: RequesterContext,
) {
  const resolved = [];
  for (const task of tasks) {
    const rkAnggotaId =
      task.rkAnggotaId ??
      (await resolveRKAnggotaForPegawai(tx, requester, task));

    await assertRequesterCanUseRKAnggota(
      tx,
      requester,
      rkAnggotaId,
      task.kegiatanId,
      task.pegawaiId,
    );

    const { pegawaiId: _pegawaiId, ...rest } = task;
    resolved.push({ ...rest, rkAnggotaId });
  }
  return resolved;
}

function ensureDateString(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new BulkDelegasiError('Format dueDate tidak valid', 400);
  }
  return date.toISOString().slice(0, 10);
}

async function validateDueDatesWithinSiklus(
  tx: TxClient,
  tasks: Awaited<ReturnType<typeof resolveTaskTargets>>,
) {
  const siklusIds = [...new Set(tasks.map((task) => task.siklusId).filter(Boolean))] as string[];
  if (siklusIds.length === 0) return;

  const siklusRows = await tx.siklusPenugasan.findMany({
    where: { id: { in: siklusIds }, deletedAt: null },
    select: { id: true, startDate: true, endDate: true },
  });
  const siklusMap = new Map(siklusRows.map((s) => [s.id, s]));

  for (const task of tasks) {
    if (!task.siklusId) continue;
    const siklus = siklusMap.get(task.siklusId);
    if (!siklus) {
      throw new BulkDelegasiError('Siklus penugasan tidak ditemukan', 404);
    }
    if (!task.dueDate) continue;

    const dueDate = ensureDateString(task.dueDate);
    const startDate = siklus.startDate.toISOString().slice(0, 10);
    const endDate = siklus.endDate.toISOString().slice(0, 10);
    if (dueDate < startDate || dueDate > endDate) {
      throw new BulkDelegasiError('dueDate aktivitas harus berada dalam rentang siklus', 400);
    }
  }
}

async function createAktivitasMany(tx: TxClient, tasks: Awaited<ReturnType<typeof resolveTaskTargets>>) {
  const created = [];
  for (const task of tasks) {
    const existing = await tx.aktivitas.findFirst({
      where: {
        rkAnggotaId: task.rkAnggotaId,
        kegiatanId: task.kegiatanId ?? null,
        siklusId: task.siklusId ?? null,
        name: task.name,
        deletedAt: null,
      },
      include: aktivitasInclude,
    });
    if (existing) {
      created.push(existing);
      continue;
    }

    const code = task.code ?? (await generateNextAktivitasCode(tx, task.rkAnggotaId, task.kegiatanId));
    const aktivitas = await tx.aktivitas.create({
      data: {
        rkAnggotaId: task.rkAnggotaId,
        kegiatanId: task.kegiatanId ?? null,
        siklusId: task.siklusId ?? null,
        kategoriPekerjaanId: task.kategoriPekerjaanId ?? null,
        code,
        name: task.name,
        description: task.description,
        status: task.status ?? 'TODO',
        origin: 'TOP_DOWN',
        tipePeriode: 'PERIODIK',
        output: task.output,
        jumlahTarget: task.jumlahTarget,
        satuanTarget: task.satuanTarget,
        buktiUrl: task.buktiUrl ?? null,
        buktiFilePath: task.buktiFilePath ?? null,
        startDate: task.startDate ? new Date(task.startDate) : undefined,
        dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
        sortOrder: task.sortOrder,
      },
      include: aktivitasInclude,
    });
    created.push(aktivitas);
  }
  return created;
}

/**
 * POST /api/v1/aktivitas/bulk
 * Membuat banyak aktivitas sekaligus dari ketua tim ke anggotanya.
 * Setiap rkAnggotaId unik diperiksa akses-nya terlebih dahulu.
 */
export async function POST(request: NextRequest) {
  try {
    // 1. Autentikasi sesi
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    // 2. Validasi body request
    const body = await request.json();
    const v = bulkDelegasiSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: v.error.errors },
        { status: 400 },
      );
    }

    // 3. Resolve target pegawai/RK dan buat aktivitas dalam satu transaksi.
    // Role diambil dari session — tidak perlu raw prisma.pegawai.findUnique.
    const requester = {
      pegawaiId,
      isAdmin: isAdminOrHR(session as AuthSession),
    };
    const data = await prisma.$transaction(async (tx) => {
      const tasks = await resolveTaskTargets(tx, v.data.tasks, requester);
      await validateDueDatesWithinSiklus(tx, tasks);
      return createAktivitasMany(tx, tasks);
    });

    // 4. Invalidasi cache planning view dan balas sukses
    await invalidatePlanningViews();

    return NextResponse.json(
      {
        success: true,
        data,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof BulkDelegasiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Error bulk creating aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
