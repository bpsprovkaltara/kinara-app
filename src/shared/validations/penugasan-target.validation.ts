/**
 * Validation Schemas: PenugasanTarget
 *
 * Zod schemas untuk validasi data PenugasanTarget.
 */

import { z } from "zod";

export const StatusPenurunanEnum = z.enum([
  'DITUGASKAN',
  'DITERIMA',
  'USULAN_REVISI',
  'DISETUJUI',
  'DITOLAK',
]);

export const SatuanTargetEnum = z.enum([
  'DOKUMEN',
  'KEGIATAN',
  'LAPORAN',
  'ORANG',
]);

export const CreatePenugasanTargetSchema = z.object({
  sumberTimId: z.string().uuid('ID Tim sumber tidak valid'),
  targetTimId: z.string().uuid('ID Tim target tidak valid'),
  ikuId: z.string().uuid('ID IKU tidak valid').optional(),
  rkKetuaSumberId: z.string().uuid('ID RK Ketua sumber tidak valid').optional(),
  judul: z.string().min(1, 'Judul wajib diisi').max(500, 'Judul maksimal 500 karakter'),
  deskripsi: z.string().max(2000, 'Deskripsi maksimal 2000 karakter').optional(),
  targetNilai: z.number().nonnegative('Target nilai tidak boleh negatif').optional(),
  satuan: SatuanTargetEnum.optional(),
  dueDate: z.string().datetime().optional().transform((v) => (v ? new Date(v) : undefined)),
});

export const AjukanRevisiPenugasanTargetSchema = z.object({
  targetUsulan: z.number().nonnegative('Target usulan tidak boleh negatif'),
});

export const PenugasanTargetIdSchema = z.object({
  id: z.string().uuid('ID Penugasan Target tidak valid'),
});

export const PenugasanTargetFilterSchema = z.object({
  sumberTimId: z.string().uuid().optional(),
  targetTimId: z.string().uuid().optional(),
  status: StatusPenurunanEnum.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreatePenugasanTargetInput = z.infer<typeof CreatePenugasanTargetSchema>;
export type AjukanRevisiPenugasanTargetInput = z.infer<typeof AjukanRevisiPenugasanTargetSchema>;
export type PenugasanTargetFilterInput = z.infer<typeof PenugasanTargetFilterSchema>;
