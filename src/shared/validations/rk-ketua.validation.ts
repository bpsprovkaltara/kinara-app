import { z } from 'zod';

export const RKStatusEnum = z.enum(['DRAFT', 'DIAJUKAN', 'DISETUJUI', 'REVISI', 'FINAL']);

export const CreateRKKetuaSchema = z.object({
  ikiJptId: z.string().uuid('Invalid IKI JPT ID'),
  timId: z.string().uuid('Invalid tim ID'),
  code: z.string().min(1, 'Code is required').max(50, 'Code is too long'),
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  status: RKStatusEnum.optional().default('DRAFT'),
  sortOrder: z.number().optional(),
});

export const UpdateRKKetuaSchema = z.object({
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  status: RKStatusEnum,
  sortOrder: z.number().optional(),
}).partial();

export const RKKetuaIdSchema = z.object({
  id: z.string().uuid('Invalid RK Ketua ID'),
});

export type CreateRKKetuaInput = z.infer<typeof CreateRKKetuaSchema>;
export type UpdateRKKetuaInput = z.infer<typeof UpdateRKKetuaSchema>;
