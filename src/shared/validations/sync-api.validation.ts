/**
 * Modul: validasi query snapshot dan payload keanggotaan Sync API tim.
 */
import { z } from 'zod';

/** Ringkasan tim yang sama pada snapshot dan changes (issue #96). */
export const SyncTimSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  kipappTimId: z.string().nullable(),
  unitKerja: z
    .object({ id: z.string().uuid(), name: z.string(), code: z.string(), menaraUnitKerjaId: z.string().nullable() })
    .nullable(),
  periode: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
      year: z.number().int(),
      startDate: z.string(),
      endDate: z.string(),
    })
    .nullable(),
  deletedAt: z.string().nullable(),
});

const SyncTimPegawaiSchema = z.object({ nip: z.string(), menaraPegawaiId: z.string().nullable() });

export const SyncTimMembershipItemSchema = z.object({
  id: z.string().uuid(),
  timId: z.string().uuid(),
  pegawaiId: z.string().uuid(),
  isKetua: z.boolean(),
  tanggalMulai: z.string(),
  tanggalSelesai: z.string().nullable(),
  sumber: z.enum(['MANUAL', 'KIPAPP']),
  status: z.string(),
  catatan: z.string().nullable(),
  deletedAt: z.string().nullable(),
  statusUpdatedAt: z.string().nullable(),
  updatedAt: z.string(),
  tim: SyncTimSummarySchema,
  pegawai: SyncTimPegawaiSchema,
});

export const SyncTimMembershipSnapshotSchema = z.object({
  items: z.array(SyncTimMembershipItemSchema),
  snapshotCursor: z.string().min(1),
  nextAfterId: z.string().uuid().nullable(),
  hasMore: z.boolean(),
});

export const SyncTimSnapshotQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(100),
  after: z.string().uuid().optional(),
  snapshotCursor: z.string().min(1).optional(),
});


/** Keadaan lengkap AnggotaTim pada saat satu perubahan (issue #56). */
export const SyncTimMembershipChangeStateSchema = z.object({
  id: z.string().uuid(),
  timId: z.string().uuid(),
  pegawaiId: z.string().uuid(),
  isKetua: z.boolean(),
  tanggalMulai: z.string(),
  tanggalSelesai: z.string().nullable(),
  sumber: z.enum(['MANUAL', 'KIPAPP']),
  status: z.string(),
  catatan: z.string().nullable(),
  deletedAt: z.string().nullable(),
  statusUpdatedAt: z.string().nullable(),
  updatedAt: z.string(),
  // Ringkasan tim sama dengan snapshot. TIM_DIUBAH/TIM_DIHAPUS membawa keadaan tim
  // saat perubahan (issue #58); entri lain memakai keadaan terkini saat dibaca.
  tim: SyncTimSummarySchema,
  pegawai: SyncTimPegawaiSchema,
});

export const SyncTimMembershipChangeTypeSchema = z.enum([
  'TAMBAH',
  'KELUAR',
  'UBAH_PERAN',
  'UBAH_STATUS',
  'TIM_DIUBAH',
  'TIM_DIHAPUS',
]);

export const SyncTimMembershipChangeItemSchema = z.object({
  cursor: z.string().min(1),
  changeType: SyncTimMembershipChangeTypeSchema,
  occurredAt: z.string(),
  membership: SyncTimMembershipChangeStateSchema,
});

export const SyncTimMembershipChangesPageSchema = z.object({
  items: z.array(SyncTimMembershipChangeItemSchema),
  nextCursor: z.string().min(1),
  hasMore: z.boolean(),
});

export const SyncTimChangesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(100),
  cursor: z.string().min(1).optional(),
  snapshotCursor: z.string().min(1).optional(),
});

export type SyncTimMembershipChangeType = z.infer<typeof SyncTimMembershipChangeTypeSchema>;
export type SyncTimMembershipChangeItem = z.infer<typeof SyncTimMembershipChangeItemSchema>;
export type SyncTimMembershipChangesPage = z.infer<typeof SyncTimMembershipChangesPageSchema>;

export type SyncTimMembershipItem = z.infer<typeof SyncTimMembershipItemSchema>;
export type SyncTimMembershipSnapshot = z.infer<typeof SyncTimMembershipSnapshotSchema>;
