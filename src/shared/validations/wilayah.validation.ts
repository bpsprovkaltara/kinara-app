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

export type CreateWilayahInput = z.infer<typeof CreateWilayahSchema>;
export type UpdateWilayahInput = z.infer<typeof UpdateWilayahSchema>;
