/**
 * Modul: Policy: access-aktivitas-policy.ts
 * Tanggung jawab: Kebijakan otorisasi lintas hierarki resource + validasi domain Aktivitas.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { resolveStatusTautan } from '@/core/services/aktivitas-status-tautan';
import { isKetuaOfPegawai } from './team-membership';
import { LOGIN_ELIGIBLE_EMPLOYEE_STATUSES } from '@/core/policies/login-eligibility';
import { isAdminRole } from '@/shared/constants/role.constants';

export type AccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isOwner: boolean; isKetua: boolean; isAdmin: boolean };
};

const rkAnggotaAccessSelect = {
  anggota: {
    where: { deletedAt: null },
    select: { pegawaiId: true },
  },
  proyek: {
    select: {
      // rkKetua bisa null jika proyek belum terhubung — select tanpa NonNullable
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
};

function evaluateRkAnggotaAccess(
  rkAnggota: {
    anggota: { pegawaiId: string }[];
    proyek: {
      rkKetua: {
        tim: { anggota: { pegawaiId: string; isKetua: boolean }[] };
      } | null;
    } | null;
  } | null | undefined,
  pegawaiId: string,
): { isOwner: boolean; isKetua: boolean } {
  if (!rkAnggota) return { isOwner: false, isKetua: false };
  const isOwner = rkAnggota.anggota.some((a) => a.pegawaiId === pegawaiId);
  // Traversal null-safe: proyek atau rkKetua bisa null jika data tidak lengkap
  const timAnggota = rkAnggota.proyek?.rkKetua?.tim?.anggota ?? [];
  const isKetua = timAnggota.some(
    (a) => a.pegawaiId === pegawaiId && a.isKetua,
  );
  return { isOwner, isKetua };
}

export async function evaluateAktivitasAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  aktivitasId: string,
): Promise<AccessDecision> {
  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    select: { role: true },
  });

  const isAdmin = isAdminRole(pegawai?.role);
  if (isAdmin) {
    return {
      allowed: true,
      context: { isOwner: true, isKetua: true, isAdmin: true },
    };
  }

  const aktivitas = await prisma.aktivitas.findUnique({
    where: { id: aktivitasId },
    select: {
      rkAnggotaId: true,
      pegawaiId: true,
      rkAnggota: { select: { deletedAt: true, ...rkAnggotaAccessSelect } },
      tautanRkSkp: { where: { deletedAt: null }, select: { id: true }, take: 1 },
    },
  });

  if (!aktivitas) {
    return { allowed: false, reason: "Aktivitas not found" };
  }

  const statusTautan = resolveStatusTautan({
    rkAnggotaId: aktivitas.rkAnggotaId,
    rkAnggotaDeletedAt: aktivitas.rkAnggota?.deletedAt,
    tertautRkSkp: aktivitas.tautanRkSkp.length > 0,
  });

  let isOwner: boolean;
  let isKetua: boolean;
  if (statusTautan === "TERTAUT_RK_SKP") {
    // Isi SKP pribadi: hanya pemilik (dan admin di atas), tidak termasuk ketua tim (spec #223).
    isOwner = aktivitas.pegawaiId === pegawaiId;
    isKetua = false;
  } else if (statusTautan === "BELUM_TERTAUT") {
    // Belum tertaut (M2 §4.1): pemilik = pegawaiId; ketua = ketua Tim aktif mana pun
    // tempat pemilik punya keanggotaan aktif.
    isOwner = aktivitas.pegawaiId === pegawaiId;
    isKetua =
      aktivitas.pegawaiId !== null &&
      (await isKetuaOfPegawai(prisma, pegawaiId, aktivitas.pegawaiId));
  } else if (statusTautan === "PERLU_TAUTAN_ULANG") {
    const rk = evaluateRkAnggotaAccess(aktivitas.rkAnggota, pegawaiId);
    // Kartu lama sudah dibuang. Pemilik tetap pegawaiId. Ketua yang masih
    // se-tim dengan pemilik boleh masuk; use case yang menolak ketua tim lain.
    isOwner = rk.isOwner || aktivitas.pegawaiId === pegawaiId;
    isKetua =
      aktivitas.pegawaiId !== null &&
      (await isKetuaOfPegawai(prisma, pegawaiId, aktivitas.pegawaiId));
  } else {
    const rk = evaluateRkAnggotaAccess(aktivitas.rkAnggota, pegawaiId);
    // Aktivitas TERTAUT tidak memakai pegawaiId untuk otorisasi.
    isOwner = rk.isOwner;
    isKetua = rk.isKetua;
  }

  return {
    allowed: isOwner || isKetua,
    reason: isOwner || isKetua ? undefined : "Forbidden",
    context: { isOwner, isKetua, isAdmin: false },
  };
}

/**
 * Quick status sengaja lebih ketat daripada policy aktivitas umum: hanya
 * Pegawai AKTIF atau CUTI dengan membership RK aktif yang dapat mengubah statusnya.
 * Peran ketua/admin tidak memberikan bypass.
 */
export async function evaluateAktivitasQuickStatusAccess(
  prisma: PrismaClient,
  pegawaiId: string,
  aktivitasId: string,
): Promise<AccessDecision> {
  const aktivitas = await prisma.aktivitas.findFirst({
    where: { id: aktivitasId, deletedAt: null },
    select: {
      rkAnggotaId: true,
      pegawaiId: true,
      pegawai: { select: { status: true, deletedAt: true } },
      rkAnggota: {
        select: {
          anggota: {
            where: {
              pegawaiId,
              deletedAt: null,
              pegawai: { status: { in: [...LOGIN_ELIGIBLE_EMPLOYEE_STATUSES] }, deletedAt: null },
            },
            select: { pegawaiId: true },
          },
        },
      },
    },
  });

  if (!aktivitas) return { allowed: false, reason: 'Aktivitas not found' };

  // Belum tertaut (M2 §4.2): hanya pemilik AKTIF atau CUTI; ketua/admin tetap tanpa bypass.
  const isOwner =
    aktivitas.rkAnggotaId === null
      ? aktivitas.pegawaiId === pegawaiId &&
        LOGIN_ELIGIBLE_EMPLOYEE_STATUSES.some((status) => status === aktivitas.pegawai?.status) &&
        aktivitas.pegawai?.deletedAt === null
      : (aktivitas.rkAnggota?.anggota.some((anggota) => anggota.pegawaiId === pegawaiId) ?? false);
  return {
    allowed: isOwner,
    reason: isOwner ? undefined : 'Forbidden',
    context: { isOwner, isKetua: false, isAdmin: false },
  };
}

/**
 * Memvalidasi bahwa dueDate berada dalam rentang siklus penugasan.
 * Digunakan oleh route POST /aktivitas untuk menghindari raw prisma di handler.
 * Melempar NotFoundError bila siklus tidak ditemukan, atau ValidationError bila di luar rentang.
 * Pesan error identik dengan pesan yang sebelumnya ada di route handler.
 */
export async function assertDueDateWithinSiklus(
  prisma: PrismaClient,
  siklusId: string,
  dueDate: string,
): Promise<void> {
  const siklus = await prisma.siklusPenugasan.findFirst({
    where: { id: siklusId, deletedAt: null },
    select: { startDate: true, endDate: true },
  });
  if (!siklus) {
    throw new NotFoundError('Siklus penugasan tidak ditemukan');
  }
  const dueDateObj = new Date(dueDate);
  if (Number.isNaN(dueDateObj.getTime())) {
    throw new ValidationError('Format dueDate tidak valid');
  }
  const due = dueDateObj.toISOString().slice(0, 10);
  const start = siklus.startDate.toISOString().slice(0, 10);
  const end = siklus.endDate.toISOString().slice(0, 10);
  if (due < start || due > end) {
    throw new ValidationError('dueDate aktivitas harus berada dalam rentang siklus');
  }
}

export async function evaluateCreateAktivitasAccess(
  prisma: PrismaClient,
  pegawaiId: string,
  rkAnggotaId: string,
): Promise<AccessDecision> {
  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    select: { role: true },
  });

  const isAdmin = isAdminRole(pegawai?.role);
  if (isAdmin) {
    return {
      allowed: true,
      context: { isOwner: true, isKetua: true, isAdmin: true },
    };
  }

  const rkAnggota = await prisma.rKAnggota.findUnique({
    where: { id: rkAnggotaId },
    select: rkAnggotaAccessSelect,
  });

  if (!rkAnggota) {
    return { allowed: false, reason: "RK Anggota not found" };
  }

  const { isOwner, isKetua } = evaluateRkAnggotaAccess(rkAnggota, pegawaiId);

  return {
    allowed: isOwner || isKetua,
    reason: isOwner || isKetua ? undefined : "Forbidden",
    context: { isOwner, isKetua, isAdmin: false },
  };
}

/**
 * Menentukan pemilik (`pegawaiId`) aktivitas yang dibuat (M2 §3.3/§5.1):
 * default aktor sendiri; menyebut pegawai lain hanya boleh Kepala/Bagian Umum dan
 * target harus Pegawai AKTIF yang belum dihapus. Melempar AuthorizationError (403)
 * atau NotFoundError (404) seperti helper policy lain di file ini.
 */
export async function resolveCreateAktivitasOwner(
  prisma: PrismaClient,
  actorPegawaiId: string,
  requestedPegawaiId?: string | null,
): Promise<string> {
  if (!requestedPegawaiId || requestedPegawaiId === actorPegawaiId) return actorPegawaiId;

  const actor = await prisma.pegawai.findUnique({
    where: { id: actorPegawaiId },
    select: { role: true },
  });
  if (!isAdminRole(actor?.role)) {
    throw new AuthorizationError('Hanya Kepala/Bagian Umum yang dapat mencatat aktivitas untuk pegawai lain');
  }

  const target = await prisma.pegawai.findFirst({
    where: { id: requestedPegawaiId, deletedAt: null, status: 'AKTIF' },
    select: { id: true },
  });
  if (!target) throw new NotFoundError('Pegawai tidak ditemukan');
  return target.id;
}
