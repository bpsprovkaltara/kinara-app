/**
 * Modul: Util: api-list-scope.ts
 * Tanggung jawab: Helper bersama lintas layer.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';

type SessionLike = {
  user?: {
    pegawai?: {
      id?: string | null;
      role?: string | null;
      unitKerja?: { id?: string | null } | null;
    } | null;
  } | null;
} | null;

const ADMIN_ROLES = new Set(['PPK', 'ADMIN_HR']);

function getPegawai(session: SessionLike) {
  return session?.user?.pegawai ?? null;
}

function getPegawaiId(session: SessionLike): string {
  return getPegawai(session)?.id ?? '__no_pegawai__';
}

function getUnitKerjaId(session: SessionLike): string {
  return getPegawai(session)?.unitKerja?.id ?? '__no_unit_kerja__';
}

function isAdmin(session: SessionLike): boolean {
  return ADMIN_ROLES.has(getPegawai(session)?.role ?? '');
}

function isAtasan(session: SessionLike): boolean {
  return getPegawai(session)?.role === 'ATASAN';
}

/** Util: buildProyekListScope. */
export function buildProyekListScope(session: SessionLike): Prisma.ProyekWhereInput {
  if (isAdmin(session)) return {};

  if (isAtasan(session)) {
    const unitKerjaId = getUnitKerjaId(session);

    return {
      OR: [
        { pics: { some: { pegawai: { unitKerjaId } } } },
        {
          rkKetua: {
            tim: {
              anggota: {
                some: { pegawai: { unitKerjaId }, deletedAt: null },
              },
            },
          },
        },
      ],
    };
  }

  const pegawaiId = getPegawaiId(session);

  return {
    OR: [
      { pics: { some: { pegawaiId } } },
      { rkAnggota: { some: { anggota: { some: { pegawaiId, deletedAt: null } } } } },
      { rkKetua: { tim: { anggota: { some: { pegawaiId, deletedAt: null } } } } },
    ],
  };
}

/** Util: buildKegiatanListScope. */
export function buildKegiatanListScope(session: SessionLike): Prisma.KegiatanWhereInput {
  if (isAdmin(session)) return {};

  return {
    proyek: buildProyekListScope(session),
  };
}

/** Util: buildRKAnggotaListScope. */
export function buildRKAnggotaListScope(session: SessionLike): Prisma.RKAnggotaWhereInput {
  if (isAdmin(session)) return {};

  if (isAtasan(session)) {
    return {
      proyek: buildProyekListScope(session),
    };
  }

  const pegawaiId = getPegawaiId(session);

  return {
    OR: [
      { anggota: { some: { pegawaiId, deletedAt: null } } },
      {
        proyek: {
          rkKetua: {
            tim: {
              anggota: {
                some: { pegawaiId, isKetua: true, deletedAt: null },
              },
            },
          },
        },
      },
    ],
  };
}

/** Util: buildRKKetuaListScope. */
export function buildRKKetuaListScope(session: SessionLike): Prisma.RKKetuaWhereInput {
  if (isAdmin(session)) return {};

  if (isAtasan(session)) {
    return {
      tim: { unitKerjaId: getUnitKerjaId(session) },
    };
  }

  return {
    tim: {
      anggota: {
        some: { pegawaiId: getPegawaiId(session), deletedAt: null },
      },
    },
  };
}

/** Util: buildTimListScope. */
export function buildTimListScope(session: SessionLike): Prisma.TimWhereInput {
  if (isAdmin(session)) return {};

  if (isAtasan(session)) {
    return { unitKerjaId: getUnitKerjaId(session) };
  }

  return {
    anggota: {
      some: { pegawaiId: getPegawaiId(session), deletedAt: null },
    },
  };
}

/** Util: buildAktivitasListScope. */
export function buildAktivitasListScope(session: SessionLike): Prisma.AktivitasWhereInput {
  if (isAdmin(session)) return {};

  return {
    rkAnggota: buildRKAnggotaListScope(session),
  };
}

/** Util: buildPegawaiListScope. */
export function buildPegawaiListScope(session: SessionLike): Prisma.PegawaiWhereInput {
  if (isAdmin(session)) return {};

  if (isAtasan(session)) {
    return { unitKerjaId: getUnitKerjaId(session) };
  }

  return { id: getPegawaiId(session) };
}
