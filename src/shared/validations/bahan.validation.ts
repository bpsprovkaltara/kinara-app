import { z } from 'zod';

export const JenisBahanEnum = z.enum(['LINK', 'DOKUMEN', 'FOTO', 'VIDEO', 'LAINNYA']);

export const CreateBahanSchema = z.object({
  unitKerjaId: z.string().uuid(),
  jenis: JenisBahanEnum,
  judul: z.string().min(1).max(500),
  deskripsi: z.string().max(2000).optional(),
  url: z.string().url().max(2000).optional().or(z.literal('')).transform((v) => (v === '' ? undefined : v)),
  filePath: z.string().max(500).optional(),
  mimeType: z.string().max(100).optional(),
  sizeBytes: z.coerce.bigint().optional(),
  tags: z.array(z.string().max(50)).optional(),
});

export const UpdateBahanSchema = CreateBahanSchema.partial().omit({ unitKerjaId: true });

export const AttachBahanSchema = z.object({
  bahanId: z.string().uuid(),
  catatan: z.string().max(500).optional(),
});

export type CreateBahanInput = z.infer<typeof CreateBahanSchema>;
export type UpdateBahanInput = z.infer<typeof UpdateBahanSchema>;
export type AttachBahanInput = z.infer<typeof AttachBahanSchema>;
