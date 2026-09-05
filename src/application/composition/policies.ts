/**
 * Modul: Composition: policies.ts
 * Tanggung jawab: Mengikat policy/helper berbasis database ke singleton Prisma
 * agar route cukup memanggil tanpa menyentuh infrastruktur (pagar ESLint
 * `arsitektur/app-lewat-composition`).
 *
 * Route V2 tetap: auth → zod → policy (dari sini) → use case via composition.
 * Versi murni (menerima PrismaClient sebagai parameter pertama) tetap diekspor
 * modul asalnya untuk keperluan test; jangan menambah pemanggilan
 * `(prisma, ...)` baru di route.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

import * as aktivitasPolicy from '../policies/access-aktivitas-policy';
import * as kegiatanPolicy from '../policies/access-kegiatan-policy';
import * as rkAnggotaPolicy from '../policies/access-rk-anggota-policy';
import * as proyekPolicy from '../policies/access-proyek-policy';
import * as timBahanPolicy from '../policies/access-tim-bahan-policy';
import * as siklusPolicy from '../policies/access-siklus-policy';
import { listKipappImportBatches as listKipappImportBatchesPure } from '../services/kipapp/kipapp-import-service';
import * as laporanPolicy from '../policies/access-laporan-bulanan-policy';
import * as bahanPolicy from '../policies/access-bahan-policy';
import * as teamMembership from '../policies/team-membership';
import * as unitScope from '../policies/unit-scope-policy';
import * as cronLock from '@/shared/utils/cron-advisory-lock';
import * as notification from '@/shared/utils/create-notification';
import { cleanupOrphanedUploads as cleanupOrphanedUploadsPure } from '@/infrastructure/uploads/staged-upload-service';
import {
  stageUpload as stageUploadPure,
  deleteStagedUploadByPath as deleteStagedUploadByPathPure,
  findLampiranAktivitasIdByPath as findLampiranAktivitasIdByPathPure,
  claimStagedUploadAsLampiran as claimStagedUploadAsLampiranPure,
} from '@/infrastructure/uploads/staged-upload-service';
import {
  importKipappPayload as importKipappPayloadPure,
  reprocessKipappRawPayload as reprocessKipappRawPayloadPure,
} from '../services/kipapp/kipapp-import-service';

/** Ikat helper ke singleton Prisma; tanda tangan sisanya tidak berubah. */
function bind<P extends unknown[], R>(fn: (prisma: PrismaClient, ...args: P) => R) {
  return (...args: P): R => fn(prisma, ...args);
}

export const evaluateAktivitasAccessPolicy = bind(aktivitasPolicy.evaluateAktivitasAccessPolicy);
export const evaluateCreateAktivitasAccess = bind(aktivitasPolicy.evaluateCreateAktivitasAccess);
export const evaluateAktivitasQuickStatusAccess = bind(aktivitasPolicy.evaluateAktivitasQuickStatusAccess);
export const assertDueDateWithinSiklus = bind(aktivitasPolicy.assertDueDateWithinSiklus);
export const evaluateKegiatanAccessPolicy = bind(kegiatanPolicy.evaluateKegiatanAccessPolicy);
export const getKegiatanProyekId = bind(kegiatanPolicy.getKegiatanProyekId);
export const evaluateKegiatanEditAccessPolicy = bind(kegiatanPolicy.evaluateKegiatanEditAccessPolicy);
export const evaluateRKAnggotaAccessPolicy = bind(rkAnggotaPolicy.evaluateRKAnggotaAccessPolicy);
export const evaluateRKAnggotaCreateAccess = bind(rkAnggotaPolicy.evaluateRKAnggotaCreateAccess);
export const evaluateProyekAccessPolicy = bind(proyekPolicy.evaluateProyekAccessPolicy);
export const evaluateProyekEditAccessPolicy = bind(proyekPolicy.evaluateProyekEditAccessPolicy);
export const evaluateTimBahanAccessPolicy = bind(timBahanPolicy.evaluateTimBahanAccessPolicy);
export const assertKetuaOfSiklus = bind(siklusPolicy.assertKetuaOfSiklus);
export const getAccessibleSiklusTimIds = bind(siklusPolicy.getAccessibleSiklusTimIds);
export const evaluateLaporanBulananAccessPolicy = bind(laporanPolicy.evaluateLaporanBulananAccessPolicy);
export const evaluateBahanAccessPolicy = bind(bahanPolicy.evaluateBahanAccessPolicy);
export const isKetuaTim = bind(teamMembership.isKetuaTim);
export const isKetuaOfPegawai = bind(teamMembership.isKetuaOfPegawai);
export const isKetuaOfAnyActiveTim = bind(teamMembership.isKetuaOfAnyActiveTim);
export const getKetuaTimIds = bind(teamMembership.getKetuaTimIds);
export const getMemberTimIds = bind(teamMembership.getMemberTimIds);
export const getTimIdFromRKAnggota = bind(teamMembership.getTimIdFromRKAnggota);
export const getTimIdFromAktivitas = bind(teamMembership.getTimIdFromAktivitas);
export const unitScopeOf = bind(unitScope.unitScopeOf);
export const withCronAdvisoryLock = bind(cronLock.withCronAdvisoryLock);
export const notifyTimKetua = bind(notification.notifyTimKetua);
export const notifyPegawaiById = bind(notification.notifyPegawaiById);
export const cleanupOrphanedUploads = bind(cleanupOrphanedUploadsPure);
export const stageUpload = bind(stageUploadPure);
export const deleteStagedUploadByPath = bind(deleteStagedUploadByPathPure);
export const findLampiranAktivitasIdByPath = bind(findLampiranAktivitasIdByPathPure);
export const claimStagedUploadAsLampiran = bind(claimStagedUploadAsLampiranPure);
export const listRecentlyClosedSiklus = bind(siklusPolicy.listRecentlyClosedSiklus);
export const listKipappImportBatches = bind(listKipappImportBatchesPure);
export const importKipappPayload = bind(importKipappPayloadPure);
export const reprocessKipappRawPayload = bind(reprocessKipappRawPayloadPure);
