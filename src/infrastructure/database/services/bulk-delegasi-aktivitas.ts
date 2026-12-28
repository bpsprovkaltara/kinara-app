/**
 * Modul: Infrastructure service — bulk delegasi aktivitas
 * Tanggung jawab: Transaksi Prisma untuk resolve RK Anggota + create many aktivitas.
 * Dipanggil dari use case; route HTTP tidak boleh memegang $transaction.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { recordWhatsappMessages } from '@/infrastructure/database/services/whatsapp-outbox';
import { AuthorizationError } from '@/core/errors/domain-error';
import { ValidationError } from '@/core/errors/domain-error';
import { NotFoundError } from '@/core/errors/domain-error';
import { ConflictError } from '@/core/errors/domain-error';
import type {
  BulkDelegasiRequester,
  BulkDelegasiTaskInput,
  IBulkDelegasiAktivitasExecutor,
} from '@/core/use-cases/aktivitas/BulkCreateAktivitas';

type TxClient = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];
type BulkDelegasiTask = BulkDelegasiTaskInput;

export type { BulkDelegasiRequester };

const aktivitasInclude = {
  rkAnggota: {
    include: {
      anggota: {
        // Anggota yang sudah dikeluarkan tidak boleh ikut dikabari.
        where: { deletedAt: null },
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
  requester: BulkDelegasiRequester,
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
    throw new NotFoundError('RK Anggota not found');
  }

  if (pegawaiId && !rkAnggota.anggota.some((anggota) => anggota.pegawaiId === pegawaiId)) {
    throw new ValidationError('Pegawai tidak terhubung ke RK Anggota yang dipilih');
  }

  if (kegiatanId) {
    const kegiatan = await tx.kegiatan.findFirst({
      where: { id: kegiatanId, deletedAt: null },
      select: { proyekId: true },
    });
    if (!kegiatan || kegiatan.proyekId !== rkAnggota.proyekId) {
      throw new ValidationError(
        'Kegiatan harus berada di proyek yang sama dengan RK Anggota',
      );
    }
  }

  if (requester.isAdmin) return;

  const isOwner = rkAnggota.anggota.some((anggota) => anggota.pegawaiId === requester.pegawaiId);
  const isKetua = rkAnggota.proyek.rkKetua.tim.anggota.some(
    (anggota) => anggota.pegawaiId === requester.pegawaiId && anggota.isKetua,
  );
  if (!isOwner && !isKetua) {
    throw new AuthorizationError('Forbidden');
  }
}

async function resolveRKAnggotaForPegawai(
  tx: TxClient,
  requester: BulkDelegasiRequester,
  task: BulkDelegasiTask,
): Promise<string> {
  if (!task.kegiatanId) {
    throw new ValidationError('kegiatanId wajib diisi saat target menggunakan pegawaiId');
  }
  if (!task.pegawaiId) {
    throw new ValidationError('pegawaiId wajib diisi saat target tidak memakai RK Anggota');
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
    throw new NotFoundError('Kegiatan not found');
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
    throw new AuthorizationError(
      'Forbidden: hanya ketua tim kegiatan yang boleh membuat RK Anggota otomatis',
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
    throw new AuthorizationError('Pegawai tujuan harus anggota aktif pada tim kegiatan');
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
    throw new ConflictError(
      'Pegawai tujuan memiliki lebih dari satu RK Anggota aktif pada proyek ini',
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
  requester: BulkDelegasiRequester,
) {
  const resolved = [];
  for (const task of tasks) {
    const rkAnggotaId =
      task.rkAnggotaId ?? (await resolveRKAnggotaForPegawai(tx, requester, task));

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
    throw new ValidationError('Format dueDate tidak valid');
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
      throw new NotFoundError('Siklus penugasan tidak ditemukan');
    }
    if (!task.dueDate) continue;

    const dueDate = ensureDateString(task.dueDate);
    const startDate = siklus.startDate.toISOString().slice(0, 10);
    const endDate = siklus.endDate.toISOString().slice(0, 10);
    if (dueDate < startDate || dueDate > endDate) {
      throw new ValidationError('dueDate aktivitas harus berada dalam rentang siklus');
    }
  }
}

async function createAktivitasMany(
  tx: TxClient,
  tasks: Awaited<ReturnType<typeof resolveTaskTargets>>,
) {
  const createdRows = [];
  const assignments = [];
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
      createdRows.push(existing);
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
        status: (task.status as 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | undefined) ?? 'TODO',
        origin: 'TOP_DOWN',
        tipePeriode: 'PERIODIK',
        output: task.output as
          | 'LAPORAN'
          | 'PRESENTASI'
          | 'RAPAT_KOORDINASI'
          | 'DOKUMEN_ADMINISTRASI'
          | 'PENGAWASAN_LAPANGAN'
          | undefined,
        jumlahTarget: task.jumlahTarget,
        satuanTarget: task.satuanTarget as 'DOKUMEN' | 'KEGIATAN' | 'LAPORAN' | 'ORANG' | undefined,
        buktiUrl: task.buktiUrl ?? null,
        buktiFilePath: task.buktiFilePath ?? null,
        startDate: task.startDate ? new Date(task.startDate) : undefined,
        dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
        sortOrder: task.sortOrder,
      },
      include: aktivitasInclude,
    });
    createdRows.push(aktivitas);
    assignments.push({
      rkAnggotaId: task.rkAnggotaId,
      aktivitasId: aktivitas.id,
      // Delegasi selalu tertaut (task.rkAnggotaId sudah di-resolve); `?.` hanya untuk tipe nullable M2.
      pegawaiIds: aktivitas.rkAnggota?.anggota.map((anggota) => anggota.pegawaiId) ?? [],
    });
  }
  return { data: createdRows, assignments };
}

/**
 * Adapter Prisma untuk port IBulkDelegasiAktivitasExecutor.
 * Domain errors di-throw agar use case mengembalikan err(...) dengan kode benar.
 */
export class PrismaBulkDelegasiAktivitasExecutor implements IBulkDelegasiAktivitasExecutor {
  async execute(tasks: BulkDelegasiTaskInput[], requester: BulkDelegasiRequester) {
    return prisma.$transaction(async (tx) => {
      const resolved = await resolveTaskTargets(tx, tasks, requester);
      await validateDueDatesWithinSiklus(tx, resolved);
      const result = await createAktivitasMany(tx, resolved);
      await recordWhatsappMessages(tx, 'PENUGASAN_BARU', result.assignments.flatMap((assignment) => assignment.pegawaiIds));
      return result;
    });
  }
}

/** Convenience function — prefer class via composition untuk testability. */
export async function executeBulkDelegasiAktivitas(
  tasks: BulkDelegasiTaskInput[],
  requester: BulkDelegasiRequester,
) {
  return new PrismaBulkDelegasiAktivitasExecutor().execute(tasks, requester);
}
