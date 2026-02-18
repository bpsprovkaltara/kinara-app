import { z } from 'zod';

export const RKStatusEnum = z.enum(['DRAFT', 'DIAJUKAN', 'DISETUJUI', 'REVISI', 'FINAL']);

export const CreateRKKetuaSchema = z.object({
  ikuId: z.string().uuid('Invalid IKU ID'),
  timId: z.string().uuid('Invalid tim ID'),
  code: z
    .string()
    .min(1, 'Code is required')
    .max(50, 'Code is too long')
    .regex(/^RKK-\d{2,}$/, 'Code must match format RKK-XX (e.g., RKK-01)')
    .optional(),
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  status: RKStatusEnum.optional().default('DRAFT'),
  sortOrder: z.number().optional(),
});

export const UpdateRKKetuaSchema = z.object({
  code: z
    .string()
    .min(1, 'Code is required')
    .max(50, 'Code is too long')
    .regex(/^RKK-\d{2,}$/, 'Code must match format RKK-XX (e.g., RKK-01)'),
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
