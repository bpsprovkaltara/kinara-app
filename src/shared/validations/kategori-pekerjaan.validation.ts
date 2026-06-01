/**
 * Modul: Validasi: kategori-pekerjaan.validation.ts
 * Tanggung jawab: Schema Zod input API untuk kategori pekerjaan (validasi).
 */

import { z } from 'zod';

export const listKategoriPekerjaanSchema = z.object({
  isActive: z.coerce.boolean().optional(),
  search: z.string().optional(),
});
