import { z } from 'zod';

export const CreateRKJPTSchema = z.object({
  pegawaiId: z.string().uuid('Invalid pegawai ID'),
  organizationId: z.string().uuid('Invalid organization ID'),
  periodeId: z.string().uuid('Invalid periode ID'),
  unitKerjaId: z.string().uuid('Invalid unit kerja ID'),
  code: z.string().min(1, 'Code is required').max(50, 'Code is too long'),
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  sortOrder: z.number().optional(),
});

export const UpdateRKJPTSchema = z.object({
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  sortOrder: z.number().optional(),
}).partial();

export const RKJPTIdSchema = z.object({
  id: z.string().uuid('Invalid RKJPT ID'),
});

export type CreateRKJPTInput = z.infer<typeof CreateRKJPTSchema>;
export type UpdateRKJPTInput = z.infer<typeof UpdateRKJPTSchema>;
