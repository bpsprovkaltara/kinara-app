/**
 * Modul: port persistensi sinkronisasi Menara.
 * Operasi write wajib memverifikasi lease token di transaksi yang sama.
 */
export type MenaraUnitDescriptor = { id: string; code: string; kodeBps: string | null; name: string };
export type MenaraPegawaiRecord = {
  id: string; nip: string; nipBps: string | null; namaLengkap: string; email: string; unitKerjaId: string;
  unitKerja?: MenaraUnitDescriptor; jabatan: string; jenisJabatan: 'JPT' | 'ADMINISTRATOR' | 'PENGAWAS' | 'PELAKSANA' | 'FUNGSIONAL';
  golongan: string; eselon: string | null; status: 'AKTIF' | 'CUTI' | 'PENSIUN' | 'PINDAH' | 'NON_AKTIF';
  tanggalMasuk: string; updatedAt: string; deleted: boolean; nomorHp?: string | null; foto?: string | null;
};

export type SyncCounters = { created: number; adopted: number; updated: number; deactivated: number; unchanged: number; unknownTombstones: number };
export type SyncInspection = { unmatchedUnits: MenaraUnitDescriptor[]; identityConflicts: Array<{ menaraPegawaiId: string; nip: string }>; emailConflicts: string[] };

export interface IMenaraSyncRepository {
  acquireLease(mode: 'snapshot' | 'incremental', ttlMs: number): Promise<{ token: string; cursor: string | null }>;
  renewLease(token: string, ttlMs: number): Promise<void>;
  inspectSnapshot(pegawai: MenaraPegawaiRecord[]): Promise<SyncInspection>;
  applySnapshotPage(token: string, pegawai: MenaraPegawaiRecord[]): Promise<SyncCounters>;
  reconcileSnapshot(token: string, seenIds: string[]): Promise<number>;
  applyIncrementalPage(token: string, changes: Array<{ cursor: string; action?: string; pegawai?: MenaraPegawaiRecord }>, nextCursor: string, options?: { publishCursor?: boolean }): Promise<SyncCounters>;
  complete(token: string, input: { cursor?: string; summary: unknown; recordSuccess?: boolean }): Promise<void>;
  fail(token: string, safeError: string): Promise<void>;
}
