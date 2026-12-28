/**
 * Modul: cutover RK Anggota hasil importer lama (spec M1 §4.5).
 * Importer lama membuat satu RK kasar per Proyek×Pegawai (kode `RKA-{proyekid}-{pegawaiid}`)
 * yang melebur banyak RK KIPAPP. Modul ini menginventarisasi (read-only) dan menggantinya
 * dengan RK per-`rkproyekid` tanpa kehilangan atau salah atribusi aktivitas.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { rkProyekEntrySchema, type RkProyekEntry } from '@/shared/validations/kipapp.validation';
import {
  KIPAPP_ENTRY_TX_OPTIONS,
  KipappEntryError,
  emptyEntityCounters,
  record,
  type EntityCounters,
  type Tx,
} from '@/application/services/kipapp/kipapp-entry';
import { clipName } from '@/application/services/kipapp/kipapp-resolvers';
import { rkAnggotaCode, upsertRkFromRow } from '@/application/services/kipapp/kipapp-rk-anggota';

const LEGACY_CODE = /^RKA-(\d+)-(\d+)$/;

export function legacyRkCode(kipappProyekId: string, kipappPegawaiId: string): string {
  return `RKA-${kipappProyekId}-${kipappPegawaiId}`;
}

export type LegacyRk = {
  id: string;
  kipappProyekId: string;
  kipappPegawaiId: string;
  associationId: string;
  unprovenAnchors: string[];
  /** Termasuk aktivitas soft-deleted: FK-nya tetap menunjuk RK lama. */
  aktivitasIds: string[];
};

/**
 * RK lama dikenali dari kode + Proyek ber-ID KIPAPP + association aktif ber-anggotaid (spec §4.1).
 * `nip` mengenali pegawai yang kode RK-nya memakai ID KIPAPP lain dari tautannya sekarang.
 */
export async function findLegacyRk(db: Tx, kipappProyekId: string, kipappPegawaiId: string, nip?: string): Promise<LegacyRk | null> {
  const samaPegawai = (p: { kipappPegawaiId: string | null; nip: string }) =>
    p.kipappPegawaiId === kipappPegawaiId || (!!nip && p.nip === nip);
  const rk = await db.rKAnggota.findFirst({
    where: {
      code: legacyRkCode(kipappProyekId, kipappPegawaiId),
      deletedAt: null,
      proyek: { kipappProyekId, deletedAt: null },
      anggota: { some: { deletedAt: null, kipappAnggotaId: { not: null }, pegawai: { OR: [{ kipappPegawaiId }, ...(nip ? [{ nip }] : [])] } } },
    },
    include: {
      anggota: { where: { deletedAt: null }, include: { pegawai: { select: { kipappPegawaiId: true, nip: true } } } },
      aktivitas: { select: { id: true } },
    },
  });
  if (!rk) return null;
  const association = rk.anggota.find((a) => samaPegawai(a.pegawai));
  if (!association) return null;
  return {
    id: rk.id,
    kipappProyekId,
    kipappPegawaiId,
    associationId: association.id,
    unprovenAnchors: rk.anggota.flatMap((a) => (a.kipappRkId ? [a.kipappRkId] : [])),
    aktivitasIds: rk.aktivitas.map((a) => a.id),
  };
}

/** Pemetaan hasil review: `reuseFor` (satu tujuan) ATAU `aktivitas` (aktivitasId → rkproyekid). */
export type LegacyRkMapping = { legacyRkAnggotaId: string; reuseFor?: string; aktivitas?: Record<string, string> };

async function archiveLegacy(tx: Tx, legacy: LegacyRk, c: EntityCounters): Promise<void> {
  const now = new Date();
  // Soft delete, bukan hard delete: jejak RK kasar tetap dapat diaudit.
  const archived = await tx.anggotaRKAnggota.updateMany({ where: { rkAnggotaId: legacy.id, deletedAt: null }, data: { deletedAt: now } });
  await tx.rKAnggota.update({ where: { id: legacy.id }, data: { deletedAt: now } });
  c.updated += 1 + archived.count;
}

/**
 * Memproses satu kelompok Proyek×Pegawai secara atomik. Tanpa pemetaan, hanya kasus
 * "RK lama tanpa aktivitas" yang boleh diganti otomatis; selainnya gagal dengan
 * `LEGACY_RK_MAPPING_REQUIRED` tanpa membuat RK per-ID pada kelompok itu.
 */
export async function applyLegacyGroup(
  tx: Tx,
  input: { kipappProyekId: string; kipappPegawaiId: string; rows: RkProyekEntry[]; mapping?: LegacyRkMapping },
  c: EntityCounters,
): Promise<void> {
  const legacy = await findLegacyRk(tx, input.kipappProyekId, input.kipappPegawaiId, input.rows[0]?.nipbaru);
  if (!legacy) {
    // Kelompok sudah di-cutover sebelumnya: proses baris seperti biasa (idempoten).
    for (const row of input.rows) await upsertRkFromRow(tx, row, c);
    return;
  }
  const required = (reason: string) =>
    new KipappEntryError(
      'LEGACY_RK_MAPPING_REQUIRED',
      `RK lama ${legacy.id} (Proyek ${legacy.kipappProyekId}, Pegawai ${legacy.kipappPegawaiId}): ${reason}`,
    );

  // Tanpa baris pengganti, mengarsipkan RK lama akan menghilangkan RK tanpa penggantinya.
  if (input.rows.length === 0) throw required('tidak ada baris pengganti di payload untuk Proyek/Pegawai ini');
  if (legacy.unprovenAnchors.length > 0) {
    throw required(`anchor kipappRkId ${legacy.unprovenAnchors.join(', ')} asalnya tidak terbukti sebagai rkproyekid; butuh crosswalk eksplisit`);
  }
  if (legacy.aktivitasIds.length === 0) {
    for (const row of input.rows) await upsertRkFromRow(tx, row, c);
    await archiveLegacy(tx, legacy, c);
    return;
  }

  const mapping = input.mapping;
  if (!mapping) {
    throw required(`memiliki ${legacy.aktivitasIds.length} aktivitas; jalankan preflight lalu terapkan pemetaan eksplisit (scripts/kipapp-legacy-rk-cutover.ts)`);
  }
  if (mapping.legacyRkAnggotaId !== legacy.id) throw required('pemetaan merujuk RK lama lain');

  if (mapping.reuseFor !== undefined) {
    if (mapping.aktivitas) throw required('reuseFor dan aktivitas tidak boleh dipakai bersamaan');
    const target = input.rows.find((row) => row.rkproyekid === mapping.reuseFor);
    if (!target) throw required(`RK tujuan ${mapping.reuseFor} tidak ada di payload untuk Proyek/Pegawai ini`);
    if (await tx.anggotaRKAnggota.findUnique({ where: { kipappRkId: target.rkproyekid } })) {
      throw required(`RK tujuan ${target.rkproyekid} sudah tertaut ke RK lain`);
    }
    // Satu tujuan: ID RK lama dipakai ulang sehingga FK seluruh aktivitas tetap valid.
    await tx.rKAnggota.update({ where: { id: legacy.id }, data: { code: rkAnggotaCode(target.rkproyekid), name: clipName(target.rencanakinerja) } });
    await tx.anggotaRKAnggota.update({ where: { id: legacy.associationId }, data: { kipappRkId: target.rkproyekid, kipappAnggotaId: target.anggotaid } });
    c.updated += 2;
    for (const row of input.rows) {
      if (row.rkproyekid !== target.rkproyekid) await upsertRkFromRow(tx, row, c);
    }
    return;
  }

  const plan = mapping.aktivitas ?? {};
  const foreign = Object.keys(plan).filter((id) => !legacy.aktivitasIds.includes(id));
  if (foreign.length > 0) throw required(`aktivitas ${foreign.join(', ')} bukan milik RK lama ini`);
  const targets = new Set(input.rows.map((row) => row.rkproyekid));
  for (const aktivitasId of legacy.aktivitasIds) {
    if (!plan[aktivitasId] || !targets.has(plan[aktivitasId])) {
      throw required(`aktivitas ${aktivitasId} belum dipetakan ke RK tujuan yang ada di payload`);
    }
  }

  const rkIdByKipapp = new Map<string, string>();
  for (const row of input.rows) rkIdByKipapp.set(row.rkproyekid, (await upsertRkFromRow(tx, row, c)).id);
  for (const aktivitasId of legacy.aktivitasIds) {
    const targetRkId = rkIdByKipapp.get(plan[aktivitasId]) as string;
    const aktivitas = await tx.aktivitas.findUniqueOrThrow({ where: { id: aktivitasId } });
    if (aktivitas.deletedAt === null) {
      const clash = await tx.aktivitas.findFirst({
        where: { id: { not: aktivitas.id }, rkAnggotaId: targetRkId, kegiatanId: aktivitas.kegiatanId, code: aktivitas.code, deletedAt: null },
      });
      if (clash) {
        throw new KipappEntryError('AKTIVITAS_CODE_COLLISION', `Kode aktivitas ${aktivitas.code} sudah dipakai di RK tujuan ${plan[aktivitasId]}; selesaikan manual`);
      }
    }
    // Hanya FK yang dipindah; bukti, approval, dan relasi Kegiatan tetap utuh.
    await tx.aktivitas.update({ where: { id: aktivitas.id }, data: { rkAnggotaId: targetRkId } });
    record(c, 'updated');
  }
  await archiveLegacy(tx, legacy, c);
}

export type LegacyInventoryItem = {
  rkAnggotaId: string;
  code: string;
  kipappProyekId: string;
  kipappPegawaiId: string;
  kipappAnggotaIds: string[];
  aktivitasAktif: number;
  aktivitasTerhapus: number;
  unprovenAnchors: string[];
  suggestedAction: 'AUTO_REPLACE' | 'MAPPING_REQUIRED' | 'BLOCKED_UNPROVEN_ANCHOR';
};

/** Preflight read-only: inventaris RK lama dan anchor yang asalnya tidak terbukti. */
export async function inventoryLegacyRk(prisma: PrismaClient) {
  const rks = await prisma.rKAnggota.findMany({
    where: { deletedAt: null, code: { startsWith: 'RKA-' }, proyek: { kipappProyekId: { not: null } } },
    include: { anggota: { where: { deletedAt: null } }, aktivitas: { select: { deletedAt: true } } },
  });
  const items: LegacyInventoryItem[] = rks.flatMap((rk) => {
    const match = LEGACY_CODE.exec(rk.code);
    if (!match || !rk.anggota.some((a) => a.kipappAnggotaId !== null)) return [];
    const unprovenAnchors = rk.anggota.flatMap((a) => (a.kipappRkId ? [a.kipappRkId] : []));
    const aktivitasAktif = rk.aktivitas.filter((a) => a.deletedAt === null).length;
    const aktivitasTerhapus = rk.aktivitas.length - aktivitasAktif;
    return [{
      rkAnggotaId: rk.id,
      code: rk.code,
      kipappProyekId: match[1],
      kipappPegawaiId: match[2],
      kipappAnggotaIds: rk.anggota.flatMap((a) => (a.kipappAnggotaId ? [a.kipappAnggotaId] : [])),
      aktivitasAktif,
      aktivitasTerhapus,
      unprovenAnchors,
      suggestedAction: unprovenAnchors.length > 0
        ? 'BLOCKED_UNPROVEN_ANCHOR'
        : rk.aktivitas.length === 0 ? 'AUTO_REPLACE' : 'MAPPING_REQUIRED',
    }];
  });

  const anchored = await prisma.anggotaRKAnggota.findMany({
    where: { kipappRkId: { not: null } },
    select: { id: true, kipappRkId: true, rkAnggota: { select: { code: true } } },
  });
  const unprovenAnchors = anchored
    .filter((a) => a.rkAnggota.code !== rkAnggotaCode(a.kipappRkId as string))
    .map((a) => ({ associationId: a.id, kipappRkId: a.kipappRkId as string, rkCode: a.rkAnggota.code }));

  return { items, unprovenAnchors };
}

export type CutoverGroupResult = {
  legacyRkAnggotaId: string;
  status: 'APPLIED' | 'DRY_RUN' | 'FAILED';
  code?: string;
  message?: string;
  counters: EntityCounters;
};

class DryRunRollback extends Error {}

/** Menerapkan pemetaan yang sudah direview terhadap baris raw `rk_proyek`; satu transaksi per kelompok. */
export async function applyLegacyCutover(
  prisma: PrismaClient,
  input: { rawPayloadId: string; mappings: LegacyRkMapping[]; dryRun: boolean },
): Promise<CutoverGroupResult[]> {
  const raw = await prisma.kipappRawPayload.findUnique({ where: { id: input.rawPayloadId } });
  if (!raw || raw.scope !== 'rk_proyek' || !Array.isArray(raw.payload)) {
    throw new Error(`Raw payload rk_proyek ${input.rawPayloadId} tidak ditemukan`);
  }
  const rows = raw.payload.flatMap((item) => {
    const parsed = rkProyekEntrySchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });

  const results: CutoverGroupResult[] = [];
  for (const mapping of input.mappings) {
    const legacyRk = await prisma.rKAnggota.findUnique({ where: { id: mapping.legacyRkAnggotaId }, include: { anggota: { where: { deletedAt: null } } } });
    const match = legacyRk ? LEGACY_CODE.exec(legacyRk.code) : null;
    const fail = (message: string) =>
      results.push({ legacyRkAnggotaId: mapping.legacyRkAnggotaId, status: 'FAILED', code: 'LEGACY_RK_MAPPING_REQUIRED', message, counters: emptyEntityCounters() });
    const alreadyApplied = () =>
      results.push({ legacyRkAnggotaId: mapping.legacyRkAnggotaId, status: 'APPLIED', message: 'Sudah diterapkan sebelumnya', counters: emptyEntityCounters() });
    if (!legacyRk) {
      fail('RK lama tidak ditemukan');
      continue;
    }
    if (!match) {
      // Sukses hanya boleh dilaporkan bila RK memang sudah memakai ID tujuan (reuseFor) yang dipetakan.
      const reused = legacyRk.deletedAt === null && mapping.reuseFor !== undefined
        && legacyRk.code === rkAnggotaCode(mapping.reuseFor)
        && legacyRk.anggota.some((a) => a.kipappRkId === mapping.reuseFor);
      if (reused) alreadyApplied();
      else fail('Bukan RK hasil importer lama dan belum memakai RK tujuan yang dipetakan');
      continue;
    }
    if (legacyRk.deletedAt !== null) {
      alreadyApplied();
      continue;
    }
    const [, kipappProyekId, kipappPegawaiId] = match;
    const groupRows = rows.filter((row) => row.proyekid === kipappProyekId && row.pegawaiid === kipappPegawaiId);
    const detected = await findLegacyRk(prisma, kipappProyekId, kipappPegawaiId, groupRows[0]?.nipbaru);
    if (!detected || detected.id !== legacyRk.id) {
      fail('RK tidak memenuhi kriteria RK hasil importer lama (kode, Proyek, dan association ber-anggotaid); tidak ada yang diubah');
      continue;
    }
    const counters = emptyEntityCounters();
    try {
      await prisma.$transaction(async (tx) => {
        await applyLegacyGroup(tx, { kipappProyekId, kipappPegawaiId, rows: groupRows, mapping }, counters);
        if (input.dryRun) throw new DryRunRollback();
      }, KIPAPP_ENTRY_TX_OPTIONS);
      results.push({ legacyRkAnggotaId: mapping.legacyRkAnggotaId, status: 'APPLIED', counters });
    } catch (error) {
      if (error instanceof DryRunRollback) {
        results.push({ legacyRkAnggotaId: mapping.legacyRkAnggotaId, status: 'DRY_RUN', counters });
        continue;
      }
      results.push({
        legacyRkAnggotaId: mapping.legacyRkAnggotaId,
        status: 'FAILED',
        code: error instanceof KipappEntryError ? error.code : 'ENTRY_FAILED',
        message: error instanceof Error ? error.message : String(error),
        counters: emptyEntityCounters(),
      });
    }
  }
  return results;
}
