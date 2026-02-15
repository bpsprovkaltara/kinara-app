/**
 * Validation Schemas: IKU (Indikator Kinerja Utama)
 *
 * Zod schemas for IKU data validation.
 */

import { z } from 'zod';

export const CreateIKUSchema = z.object({
  organizationId: z.string().uuid('Invalid organization ID'),
  periodeId: z.string().uuid('Invalid periode ID'),
  timId: z.string().uuid('Invalid tim ID').optional(),
  code: z
    .string()
    .min(1, 'Code is required')
    .max(50, 'Code must be at most 50 characters')
    .regex(/^[A-Z0-9-]+$/, 'Code must contain only uppercase letters, numbers, and hyphens'),
  name: z
    .string()
    .min(1, 'Name is required')
    .max(500, 'Name must be at most 500 characters'),
  description: z
    .string()
    .max(2000, 'Description must be at most 2000 characters')
    .optional(),
  target: z
    .number()
    .min(0, 'Target must be at least 0')
    .max(100, 'Target cannot exceed 100'),
  sortOrder: z.number().optional(),
});

export const UpdateIKUSchema = z
  .object({
    timId: z.string().uuid('Invalid tim ID').nullable(),
    code: z
      .string()
      .min(1, 'Code is required')
      .max(50, 'Code must be at most 50 characters')
      .regex(/^[A-Z0-9-]+$/, 'Code must contain only uppercase letters, numbers, and hyphens'),
    name: z
      .string()
      .min(1, 'Name is required')
      .max(500, 'Name must be at most 500 characters'),
    description: z
      .string()
      .max(2000, 'Description must be at most 2000 characters')
      .nullable(),
    target: z
      .number()
      .min(0, 'Target must be at least 0')
      .max(100, 'Target cannot exceed 100'),
    sortOrder: z.number(),
  })
  .partial();

export const IKUIdSchema = z.object({
  id: z.string().uuid('Invalid IKU ID'),
});

export const IKUFilterSchema = z.object({
  organizationId: z.string().uuid().optional(),
  periodeId: z.string().uuid().optional(),
  timId: z.string().uuid().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type CreateIKUInput = z.infer<typeof CreateIKUSchema>;
export type UpdateIKUInput = z.infer<typeof UpdateIKUSchema>;
export type IKUFilters = z.infer<typeof IKUFilterSchema>;
