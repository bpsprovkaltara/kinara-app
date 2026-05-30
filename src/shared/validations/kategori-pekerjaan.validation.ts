import { z } from 'zod';

export const listKategoriPekerjaanSchema = z.object({
  isActive: z.coerce.boolean().optional(),
  search: z.string().optional(),
});
