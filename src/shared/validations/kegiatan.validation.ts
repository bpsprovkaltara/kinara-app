/**
 * Modul: Validasi: kegiatan.validation.ts
 * Tanggung jawab: Schema Zod input API untuk kegiatan (validasi).
 */

import { z } from 'zod';

export const CreateKegiatanSchema = z.object({
  proyekId: z.string().uuid('Invalid proyek ID'),
  code: z
    .string()
    .min(1)
    .max(50)
    .regex(/^KEG-\d{2,}$/, 'Code harus berformat KEG-XX')
    .optional(),
  name: z.string().min(1, 'Name is required').max(500),
  description: z.string().max(2000).optional(),
  lokasi: z.string().max(500).optional(),
  output: z.string().max(500).optional(),
  metode: z.string().max(500).optional(),
  catatan: z.string().max(2000).optional(),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
  sortOrder: z.number().optional(),
});

export const UpdateKegiatanSchema = z.object({
  code: z.string().regex(/^KEG-\d{2,}$/).optional(),
  name: z.string().min(1).max(500).optional(),
  description: z.string().max(2000).nullable().optional(),
  lokasi: z.string().max(500).nullable().optional(),
  output: z.string().max(500).nullable().optional(),
  metode: z.string().max(500).nullable().optional(),
  catatan: z.string().max(2000).nullable().optional(),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
  sortOrder: z.number().optional(),
});

/** Isian form Kegiatan di UI: semua teks, tanggal `yyyy-MM-dd`, "" = kosong. */
export const KegiatanFormSchema = z.object({
  proyekId: z.string().min(1, 'Proyek wajib dipilih'),
  name: z
    .string()
    .trim()
    .min(1, 'Nama kegiatan wajib diisi')
    .max(500, 'Nama kegiatan maksimal 500 karakter'),
  description: z.string().max(2000, 'Deskripsi maksimal 2000 karakter'),
  lokasi: z.string().max(500, 'Lokasi maksimal 500 karakter'),
  output: z.string().max(500, 'Output maksimal 500 karakter'),
  metode: z.string().max(500, 'Metode maksimal 500 karakter'),
  catatan: z.string().max(2000, 'Catatan maksimal 2000 karakter'),
  startDate: z.string(),
  endDate: z.string(),
});

export const AssignRKAnggotaSchema = z.object({
  rkAnggotaIds: z.array(z.string().uuid()).min(1, 'Minimal 1 RK Anggota'),
});

export const KegiatanIdSchema = z.object({
  id: z.string().uuid(),
});

const optionalSearchSchema = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() || undefined : value),
  z.string().max(100, 'Search is too long').optional(),
);

export const KegiatanListQuerySchema = z.object({
  proyekId: z.string().uuid('Invalid proyek ID').optional(),
  timId: z.string().uuid('Invalid Tim ID').optional(),
  search: optionalSearchSchema,
  page: z.coerce.number().int().min(1, 'Page must be greater than 0').optional().default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be greater than 0')
    .max(100, 'Limit must not exceed 100')
    .optional()
    .default(20),
});

export type CreateKegiatanInput = z.infer<typeof CreateKegiatanSchema>;
export type UpdateKegiatanInput = z.infer<typeof UpdateKegiatanSchema>;
export type KegiatanFormInput = z.infer<typeof KegiatanFormSchema>;
export type AssignRKAnggotaInput = z.infer<typeof AssignRKAnggotaSchema>;
export type KegiatanListQueryInput = z.infer<typeof KegiatanListQuerySchema>;
