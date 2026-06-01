/**
 * Modul: Validasi: wilayah.validation.ts
 * Tanggung jawab: Schema Zod input API untuk wilayah (validasi).
 */

import { z } from 'zod';

export const JenisWilayahEnum = z.enum(['PROVINSI', 'KABUPATEN', 'KOTA']);

export const CreateWilayahSchema = z.object({
  kipappWilayahId: z.string().max(100).optional(),
  kodeBps: z.string().max(20).optional(),
  nama: z.string().min(1).max(200),
  jenis: JenisWilayahEnum,
  parentId: z.string().uuid().nullable().optional(),
});

export const UpdateWilayahSchema = CreateWilayahSchema.partial();

export const WilayahListQuerySchema = z.object({
  jenis: JenisWilayahEnum.optional(),
  parentId: z.string().uuid().optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

export type CreateWilayahInput = z.infer<typeof CreateWilayahSchema>;
export type UpdateWilayahInput = z.infer<typeof UpdateWilayahSchema>;
export type WilayahListQueryInput = z.infer<typeof WilayahListQuerySchema>;
