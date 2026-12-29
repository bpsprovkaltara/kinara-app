/**
 * Validation Schemas: UnitKerja
 *
 * Zod schemas for unit kerja data validation.
 */

import { z } from "zod";

export const CreateUnitKerjaSchema = z.object({
  name: z.string().min(1, "Nama unit kerja wajib diisi").max(255, "Nama terlalu panjang"),
  code: z
    .string()
    .min(1, "Kode unit kerja wajib diisi")
    .max(50, "Kode terlalu panjang")
    .regex(/^[A-Za-z0-9._-]+$/, "Kode hanya boleh berisi huruf, angka, titik, strip, dan underscore"),
  kepalaId: z.string().uuid("Invalid kepala ID").optional().nullable(),
  sortOrder: z.number().optional().default(65535),
  slug: z.string().max(255).optional().nullable(),
  logo: z.string().max(500).optional().nullable(),
  address: z.string().max(1000).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  email: z.string().email("Format email tidak valid").optional().nullable(),
  timezone: z.string().max(100).optional().nullable(),
  jenisSatker: z.enum(["PROVINSI", "KABKOTA"]).optional().nullable(),
  indukId: z.string().uuid("Invalid induk ID").optional().nullable(),
});

export const UpdateUnitKerjaSchema = CreateUnitKerjaSchema.partial();

export const UnitKerjaIdSchema = z.object({
  id: z.string().uuid("Invalid unit kerja ID"),
});

export const UnitKerjaListQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateUnitKerjaInput = z.infer<typeof CreateUnitKerjaSchema>;
export type UpdateUnitKerjaInput = z.infer<typeof UpdateUnitKerjaSchema>;
export type UnitKerjaListQueryInput = z.infer<typeof UnitKerjaListQuerySchema>;
