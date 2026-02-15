import { z } from 'zod';

export const CreateIKIJPTSchema = z.object({
  rkJptId: z.string().uuid('Invalid RK JPT ID'),
  timId: z.string().uuid('Invalid Tim ID').optional(),
  organizationId: z.string().uuid('Invalid organization ID'),
  periodeId: z.string().uuid('Invalid periode ID'),
  code: z.string().min(1, 'Code is required').max(50, 'Code is too long'),
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  target: z.number().min(0, 'Target must be at least 0').max(100, 'Target must be at most 100'),
  sortOrder: z.number().optional(),
});

export const UpdateIKIJPTSchema = z.object({
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  target: z.number().min(0, 'Target must be at least 0').max(100, 'Target must be at most 100'),
  sortOrder: z.number().optional(),
}).partial();

export const IKIJPTIdSchema = z.object({
  id: z.string().uuid('Invalid IKI-JPT ID'),
});

export type CreateIKIJPTInput = z.infer<typeof CreateIKIJPTSchema>;
export type UpdateIKIJPTInput = z.infer<typeof UpdateIKIJPTSchema>;
