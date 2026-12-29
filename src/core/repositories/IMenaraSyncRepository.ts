/**
 * Modul: port persistensi sinkronisasi Menara.
 * Operasi write wajib memverifikasi lease token di transaksi yang sama.
 */
export type MenaraUnitDescriptor = { id: string; code: string; kodeBps: string | null; name: string };
export type MenaraPegawaiRecord = {
  id: string; nip: string; nipBps?: string | null; namaLengkap: string; email: string; unitKerjaId: string;
  unitKerja?: MenaraUnitDescriptor; jabatan: string; jenisJabatan: 'JPT' | 'ADMINISTRATOR' | 'PENGAWAS' | 'PELAKSANA' | 'FUNGSIONAL';
  golongan: string; eselon?: string | null; status: 'AKTIF' | 'CUTI' | 'PENSIUN' | 'PINDAH' | 'NON_AKTIF';
  tanggalMasuk: string; updatedAt: string; deleted: boolean; nomorHp?: string | null; foto?: string | null;
};

export type SyncCounters = { created: number; adopted: number; updated: number; deactivated: number; unchanged: number; unknownTombstones: number; conflicts: number };
/** Pegawai yang dilewati; tersimpan sampai pegawai yang sama berhasil diterapkan. */
export type MenaraSyncConflict = { menaraPegawaiId: string; nip: string; code: string };
export type SyncInspection = { unmatchedUnits: MenaraUnitDescriptor[]; identityConflicts: Array<{ menaraPegawaiId: string; nip: string }>; emailConflicts: string[] };

export interface IMenaraSyncRepository {
  acquireLease(mode: 'snapshot' | 'incremental', ttlMs: number): Promise<{ token: string; cursor: string | null }>;
  renewLease(token: string, ttlMs: number): Promise<void>;
  inspectSnapshot(pegawai: MenaraPegawaiRecord[]): Promise<SyncInspection>;
  applySnapshotPage(token: string, pegawai: MenaraPegawaiRecord[]): Promise<SyncCounters>;
  /** Menonaktifkan pegawai (dan membuang konflik) yang tak muncul di snapshot; menolak snapshot kosong. */
  reconcileSnapshot(token: string, seenIds: string[]): Promise<number>;
  applyIncrementalPage(token: string, changes: Array<{ cursor: string; action?: string; pegawai?: MenaraPegawaiRecord }>, nextCursor: string, options?: { publishCursor?: boolean }): Promise<SyncCounters>;
  complete(token: string, input: { cursor?: string; summary: unknown; recordSuccess?: boolean }): Promise<void>;
  fail(token: string, safeError: string): Promise<void>;
}
