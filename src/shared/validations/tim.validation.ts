/**
 * Validation Schemas: Tim
 *
 * Zod schemas for tim (team) data validation.
 */

import { z } from 'zod';

export const CreateTimSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name is too long'),
  description: z.string().max(1000, 'Description is too long').optional(),
  isActive: z.boolean().optional().default(true),
  ikuIds: z.array(z.string().uuid('Invalid IKU ID')).min(1, 'Minimal pilih 1 IKU'),
});

export const UpdateTimSchema = CreateTimSchema.partial();

export const AddAnggotaTimSchema = z.object({
  pegawaiId: z.string().uuid('Invalid pegawai ID'),
  isKetua: z.boolean().optional().default(false),
});

export const UpdateAnggotaTimSchema = z.object({
  isKetua: z.boolean(),
});

export const TimIdSchema = z.object({
  id: z.string().uuid('Invalid tim ID'),
});

export type CreateTimInput = z.infer<typeof CreateTimSchema>;
export type UpdateTimInput = z.infer<typeof UpdateTimSchema>;
export type AddAnggotaTimInput = z.infer<typeof AddAnggotaTimSchema>;
export type UpdateAnggotaTimInput = z.infer<typeof UpdateAnggotaTimSchema>;
