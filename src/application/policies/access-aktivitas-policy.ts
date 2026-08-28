/**
 * Modul: Policy: access-aktivitas-policy.ts
 * Tanggung jawab: Kebijakan otorisasi lintas hierarki resource + validasi domain Aktivitas.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';

export type AccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isOwner: boolean; isKetua: boolean; isAdmin: boolean };
};

const ADMIN_ROLES = ["PPK", "ADMIN_HR"];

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

  const isAdmin = ADMIN_ROLES.includes(pegawai?.role ?? "");
  if (isAdmin) {
    return {
      allowed: true,
      context: { isOwner: true, isKetua: true, isAdmin: true },
    };
  }

  // Traversal hierarki wajib memfilter soft delete pada semua node relasi
  // (aktivitas → rkAnggota → proyek → rkKetua → tim); node ter-deleted = not found.
  const aktivitas = await prisma.aktivitas.findFirst({
    where: {
      id: aktivitasId,
      deletedAt: null,
      rkAnggota: {
        deletedAt: null,
        proyek: { deletedAt: null, rkKetua: { deletedAt: null, tim: { deletedAt: null } } },
      },
    },
    select: {
      rkAnggota: { select: rkAnggotaAccessSelect },
    },
  });

  if (!aktivitas) {
    return { allowed: false, reason: "Aktivitas not found" };
  }

  const { isOwner, isKetua } = evaluateRkAnggotaAccess(aktivitas.rkAnggota, pegawaiId);

  return {
    allowed: isOwner || isKetua,
    reason: isOwner || isKetua ? undefined : "Forbidden",
    context: { isOwner, isKetua, isAdmin: false },
  };
}

/**
 * Quick status sengaja lebih ketat daripada policy aktivitas umum: hanya
 * Pegawai AKTIF dengan membership RK aktif yang dapat mengubah statusnya.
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
      rkAnggota: {
        select: {
          anggota: {
            where: {
              pegawaiId,
              deletedAt: null,
              pegawai: { status: 'AKTIF', deletedAt: null },
            },
            select: { pegawaiId: true },
          },
        },
      },
    },
  });

  if (!aktivitas) return { allowed: false, reason: 'Aktivitas not found' };

  const isOwner = aktivitas.rkAnggota.anggota.some(
    (anggota) => anggota.pegawaiId === pegawaiId,
  );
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

  const isAdmin = ADMIN_ROLES.includes(pegawai?.role ?? "");
  if (isAdmin) {
    return {
      allowed: true,
      context: { isOwner: true, isKetua: true, isAdmin: true },
    };
  }

  // Rantai relasi wajib aktif penuh; parent ter-soft-delete = not found.
  const rkAnggota = await prisma.rKAnggota.findFirst({
    where: {
      id: rkAnggotaId,
      deletedAt: null,
      proyek: { deletedAt: null, rkKetua: { deletedAt: null, tim: { deletedAt: null } } },
    },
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
