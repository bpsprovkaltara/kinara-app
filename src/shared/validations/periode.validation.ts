/**
 * Modul: Validasi: periode.validation.ts
 * Tanggung jawab: Schema Zod input API untuk periode (validasi).
 */

import { z } from 'zod';

export const PeriodeListQuerySchema = z.object({
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type PeriodeListQueryInput = z.infer<typeof PeriodeListQuerySchema>;
