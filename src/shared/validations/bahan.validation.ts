/**
 * Modul: Validasi: bahan.validation.ts
 * Tanggung jawab: Schema Zod input API untuk bahan (validasi).
 */

import { z } from 'zod';

const tagSchema = z
  .string()
  .trim()
  .min(1)
  .max(50)
  .transform((v) => v.toLowerCase());

export const CreateBahanSchema = z.object({
  unitKerjaId: z.string().uuid(),
  judul: z.string().min(1).max(500),
  deskripsi: z.string().max(2000).optional(),
  url: z.string().url().max(2000).optional().or(z.literal('')).transform((v) => (v === '' ? undefined : v)),
  filePath: z.string().max(500).optional(),
  mimeType: z.string().max(100).optional(),
  sizeBytes: z.coerce.bigint().optional(),
  tags: z.array(tagSchema).optional().default([]),
  /** Ruang lingkup visibilitas bahan. */
  scope: z.enum(['PERSONAL', 'UNIT']).default('UNIT'),
  /** URL favicon halaman yang difetch otomatis dari metadata URL. */
  faviconUrl: z
    .string()
    .url()
    .max(2000)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v === '' ? undefined : v)),
});

export const UpdateBahanSchema = CreateBahanSchema.partial().omit({ unitKerjaId: true }).extend({
  deskripsi: CreateBahanSchema.shape.deskripsi.nullable(),
  url: CreateBahanSchema.shape.url.nullable(),
  filePath: CreateBahanSchema.shape.filePath.nullable(),
  mimeType: CreateBahanSchema.shape.mimeType.nullable(),
  sizeBytes: CreateBahanSchema.shape.sizeBytes.nullable(),
  faviconUrl: CreateBahanSchema.shape.faviconUrl.nullable(),
});

export const AttachBahanSchema = z.object({
  bahanId: z.string().uuid(),
  catatan: z.string().max(500).optional(),
});

export const BahanListQuerySchema = z.object({
  unitKerjaId: z.string().uuid().optional(),
  tag: tagSchema.optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  /** Filter berdasarkan scope bahan. */
  scope: z.enum(['PERSONAL', 'UNIT']).optional(),
});

export type CreateBahanInput = z.infer<typeof CreateBahanSchema>;
export type UpdateBahanInput = z.infer<typeof UpdateBahanSchema>;
export type AttachBahanInput = z.infer<typeof AttachBahanSchema>;
export type BahanListQueryInput = z.infer<typeof BahanListQuerySchema>;
