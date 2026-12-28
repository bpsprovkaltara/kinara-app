/**
 * Modul: runner entri ingest KIPAPP (spec M1 §5).
 * Setiap unit entri ditulis dalam transaksinya sendiri: entri gagal tidak
 * menggagalkan entri lain (PARTIAL), write yang rollback tidak masuk counter,
 * dan kegagalan infrastruktur menghentikan loop dengan status ERROR.
 */

import { z } from 'zod';
import { Prisma, type PrismaClient } from '@/infrastructure/database/prisma/generated-client';

export type Tx = Prisma.TransactionClient;
export type ImportStatus = 'OK' | 'PARTIAL' | 'ERROR';
export type ImportCounters = { inserted: number; updated: number; skipped: number; failed: number };
export type EntityCounters = Omit<ImportCounters, 'failed'>;

export type KipappEntryErrorCode =
  | 'VALIDATION_ERROR'
  | 'DUPLICATE_ID_CONFLICT'
  | 'PARENT_MISSING'
  | 'HIERARCHY_CONFLICT'
  | 'OWNERSHIP_CONFLICT'
  | 'KIPAPP_ID_SOFT_DELETED'
  | 'PEGAWAI_UNRESOLVED'
  | 'LEGACY_RK_MAPPING_REQUIRED'
  | 'AKTIVITAS_CODE_COLLISION'
  | 'ENTRY_FAILED';

/** Detail kegagalan yang dipersist di `KipappImportBatch.errorDetails` (indeks entri mulai 0). */
export type EntryErrorDetail = {
  entryIndex: number;
  externalId?: string;
  code: KipappEntryErrorCode | 'NOT_PROCESSED' | 'LEASE_LOST';
  message: string;
};

/** Kegagalan terduga satu entri; entri berikutnya tetap diproses. */
export class KipappEntryError extends Error {
  constructor(readonly code: KipappEntryErrorCode, message: string) {
    super(message);
    this.name = 'KipappEntryError';
  }
}

/** Lease raw sudah diambil worker lain: berhenti tanpa write lanjutan (fencing). */
export class KipappLeaseLostError extends Error {
  readonly code = 'LEASE_LOST' as const;
  constructor() {
    super('Lease raw payload KIPAPP hilang; pemrosesan dihentikan tanpa write lanjutan');
    this.name = 'KipappLeaseLostError';
  }
}

export function emptyEntityCounters(): EntityCounters {
  return { inserted: 0, updated: 0, skipped: 0 };
}

/** Mencatat hasil akhir satu baris domain dalam transaksi entri. */
export function record(counters: EntityCounters, outcome: keyof EntityCounters): void {
  counters[outcome] += 1;
}

/** ID KIPAPP milik baris soft-deleted: ditolak, tidak direstore otomatis (spec §4.6). */
export function tombstoneError(entity: string, kipappId: string | number): KipappEntryError {
  return new KipappEntryError(
    'KIPAPP_ID_SOFT_DELETED',
    `${entity} dengan ID KIPAPP ${kipappId} sudah dihapus (soft delete); pulihkan secara eksplisit sebelum impor ulang`,
  );
}

export type ValidEntry<T> = { index: number; value: T };

/** `entries` = indeks entri kanonis yang diwakili unit; duplikat identik tidak ikut dihitung. */
export type EntryUnit<U> = { entries: number[]; externalId?: string; value: U };

export type KipappScopeHandler<T, U> = {
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  prepareUnits(
    prisma: PrismaClient,
    valid: ValidEntry<T>[],
  ): Promise<{ units: EntryUnit<U>[]; errors: EntryErrorDetail[] }>;
  /** `unregistered`: pesan per pegawai yang dilewati karena belum ada di Kinara; entrinya tetap masuk. */
  apply(tx: Tx, value: U, counters: EntityCounters): Promise<void | { warnings?: string[]; unregistered?: Iterable<string> }>;
};

/** Dipanggil di awal setiap transaksi entri; melempar `KipappLeaseLostError` bila lease hilang. */
export type Fence = (tx: Tx) => Promise<void>;
export const noFence: Fence = async () => undefined;

export type EntryRunResult = {
  status: ImportStatus;
  counters: ImportCounters;
  errorDetails: EntryErrorDetail[];
  committedUnits: number;
  errorMessage?: string;
  warnings: string[];
};

/** Roster tim besar melebihi batas default transaksi interaktif Prisma (5 detik). */
export const KIPAPP_ENTRY_TX_OPTIONS = { maxWait: 10_000, timeout: 30_000 };

const EMPTY_PAYLOAD_MESSAGE = 'Payload harus berupa array entri yang tidak kosong';

export function errorRun(message: string): EntryRunResult {
  return {
    status: 'ERROR',
    counters: { inserted: 0, updated: 0, skipped: 0, failed: 0 },
    errorDetails: [],
    committedUnits: 0,
    errorMessage: message,
    warnings: [],
  };
}

export function singleUnits<T>(valid: ValidEntry<T>[], idOf: (value: T) => string): EntryUnit<T>[] {
  return valid.map(({ index, value }) => ({ entries: [index], externalId: idOf(value), value }));
}

/**
 * Melipat kemunculan berulang ID yang sama (spec §4.2): data identik diproses sekali;
 * data berbeda menggagalkan seluruh kemunculan ID itu sebelum write.
 */
export function foldDuplicateIds<T>(
  valid: ValidEntry<T>[],
  idOf: (value: T) => string,
): { units: EntryUnit<T>[]; errors: EntryErrorDetail[] } {
  const groups = new Map<string, ValidEntry<T>[]>();
  for (const entry of valid) {
    const id = idOf(entry.value);
    groups.set(id, [...(groups.get(id) ?? []), entry]);
  }
  const units: EntryUnit<T>[] = [];
  const errors: EntryErrorDetail[] = [];
  for (const [id, group] of groups) {
    const canonical = JSON.stringify(group[0].value);
    if (group.every((entry) => JSON.stringify(entry.value) === canonical)) {
      units.push({ entries: [group[0].index], externalId: id, value: group[0].value });
      continue;
    }
    for (const entry of group) {
      errors.push({
        entryIndex: entry.index,
        externalId: id,
        code: 'DUPLICATE_ID_CONFLICT',
        message: `ID ${id} muncul ${group.length}x dengan data berbeda dalam satu payload`,
      });
    }
  }
  return { units, errors };
}

function validateEntries<T>(
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  raw: unknown[],
): { valid: ValidEntry<T>[]; errors: EntryErrorDetail[] } {
  const valid: ValidEntry<T>[] = [];
  const errors: EntryErrorDetail[] = [];
  raw.forEach((item, index) => {
    const parsed = schema.safeParse(item);
    if (parsed.success) {
      valid.push({ index, value: parsed.data });
      return;
    }
    const message = parsed.error.issues.map((issue) => `${issue.path.join('.') || '(entri)'}: ${issue.message}`).join('; ');
    errors.push({ entryIndex: index, code: 'VALIDATION_ERROR', message });
  });
  return { valid, errors };
}

/** Error yang hanya menggagalkan satu unit; selain ini dianggap kegagalan infrastruktur. */
function isEntryLevel(
  error: unknown,
): error is KipappEntryError | Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError {
  if (error instanceof KipappEntryError) return true;
  // Nilai entri ditolak validasi Prisma (mis. float untuk kolom Int): salah satu entri, bukan infrastruktur.
  if (error instanceof Prisma.PrismaClientValidationError) return true;
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  // P1xxx (koneksi) dan P2024 (pool habis) adalah kegagalan infrastruktur, bukan salah satu entri.
  return !(error.code.startsWith('P1') || error.code === 'P2024');
}

function toDetail(error: KipappEntryError | Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError) {
  if (error instanceof KipappEntryError) return { code: error.code, message: error.message };
  // Pesan mentah Prisma dapat memuat detail query, jadi tidak diteruskan.
  if (error instanceof Prisma.PrismaClientValidationError) {
    return { code: 'ENTRY_FAILED' as const, message: 'Nilai entri ditolak validasi database' };
  }
  const target = error.meta?.target ? ` pada ${String(error.meta.target)}` : '';
  return { code: 'ENTRY_FAILED' as const, message: `Write ditolak database (${error.code}${target})` };
}

/** Menjalankan satu scope: validasi per entri → unit → transaksi per unit → status. */
export async function runEntries<T, U>(
  prisma: PrismaClient,
  handler: KipappScopeHandler<T, U>,
  payload: unknown,
  fence: Fence,
): Promise<EntryRunResult> {
  if (!Array.isArray(payload) || payload.length === 0) return errorRun(EMPTY_PAYLOAD_MESSAGE);

  const validated = validateEntries(handler.schema, payload);
  const prepared = await handler.prepareUnits(prisma, validated.valid);
  const errorDetails = [...validated.errors, ...prepared.errors];
  const counters: ImportCounters = { inserted: 0, updated: 0, skipped: 0, failed: errorDetails.length };
  const warnings: string[] = [];
  let succeeded = 0;
  let committedUnits = 0;
  let fatalMessage: string | undefined;

  for (let i = 0; i < prepared.units.length; i += 1) {
    const unit = prepared.units[i];
    try {
      const { local: unitCounters, applied } = await prisma.$transaction(async (tx) => {
        await fence(tx);
        // Impor beberapa orang menulis Periode, Tim, dan RK yang sama. Tanpa antre, entri yang kalah cepat
        // ditolak (P2002) atau salah terbaca sebagai konflik kepemilikan. Lock lepas saat transaksi selesai.
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended('kipapp-import-entry', 0))`;
        const local = emptyEntityCounters();
        const applied = await handler.apply(tx, unit.value, local);
        return { local, applied };
      }, KIPAPP_ENTRY_TX_OPTIONS);
      // Counter dan laporan digabung hanya setelah commit.
      if (applied?.warnings) warnings.push(...applied.warnings);
      for (const message of applied?.unregistered ?? []) {
        errorDetails.push({ entryIndex: unit.entries[0], externalId: unit.externalId, code: 'PEGAWAI_UNRESOLVED', message });
      }
      counters.inserted += unitCounters.inserted;
      counters.updated += unitCounters.updated;
      counters.skipped += unitCounters.skipped;
      succeeded += unit.entries.length;
      committedUnits += 1;
    } catch (error) {
      if (isEntryLevel(error)) {
        counters.failed += unit.entries.length;
        const detail = toDetail(error);
        for (const entryIndex of unit.entries) errorDetails.push({ entryIndex, externalId: unit.externalId, ...detail });
        continue;
      }
      const leaseLost = error instanceof KipappLeaseLostError;
      fatalMessage = leaseLost
        ? (error as KipappLeaseLostError).message
        : `Pemrosesan dihentikan: ${error instanceof Error ? error.message : 'kegagalan tidak dikenal'}`;
      for (const rest of prepared.units.slice(i)) {
        for (const entryIndex of rest.entries) {
          counters.failed += 1;
          errorDetails.push({ entryIndex, externalId: rest.externalId, code: leaseLost ? 'LEASE_LOST' : 'NOT_PROCESSED', message: fatalMessage });
        }
      }
      break;
    }
  }

  errorDetails.sort((a, b) => a.entryIndex - b.entryIndex);
  // PARTIAL walau `failed` 0: entri yang melewati pegawai belum terdaftar belum lengkap.
  const status: ImportStatus = fatalMessage || succeeded === 0 ? 'ERROR' : errorDetails.length > 0 ? 'PARTIAL' : 'OK';
  const unregistered = new Set(errorDetails.filter((detail) => detail.code === 'PEGAWAI_UNRESOLVED').map((detail) => detail.message));
  const errorMessage = fatalMessage
    ?? errorDetails.find((detail) => detail.code !== 'PEGAWAI_UNRESOLVED')?.message
    ?? (unregistered.size > 0 ? `${unregistered.size} pegawai belum terdaftar di Kinara. Lengkapi lewat sync Menara, lalu impor ulang.` : undefined);
  return { status, counters, errorDetails, committedUnits, errorMessage, warnings };
}
