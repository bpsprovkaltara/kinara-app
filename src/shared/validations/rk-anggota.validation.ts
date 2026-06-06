/**
 * Validation Schemas: RK Anggota
 *
 * Zod schemas for RK Anggota (Rencana Kerja Anggota) data validation.
 */

import { z } from 'zod';

export const RKStatusEnum = z.enum(['DRAFT', 'DIAJUKAN', 'DISETUJUI', 'REVISI', 'FINAL']);

export const CreateRKAnggotaSchema = z.object({
  proyekId: z.string().uuid('Invalid proyek ID'),
  pegawaiIds: z.array(z.string().uuid('Invalid pegawai ID')).min(1, 'Minimal 1 anggota'),
  code: z
    .string()
    .min(1, 'Code is required')
    .max(50, 'Code is too long')
    .regex(/^RKA-\d{2,}$/, 'Code must match format RKA-XX (e.g., RKA-01)')
    .optional(),
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  status: RKStatusEnum.optional().default('DRAFT'),
  sortOrder: z.number().optional(),
});

export const UpdateRKAnggotaSchema = z.object({
  code: z
    .string()
    .min(1, 'Code is required')
    .max(50, 'Code is too long')
    .regex(/^RKA-\d{2,}$/, 'Code must match format RKA-XX (e.g., RKA-01)'),
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  status: RKStatusEnum,
  sortOrder: z.number().optional(),
}).partial();

export const RKAnggotaIdSchema = z.object({
  id: z.string().uuid('Invalid RK Anggota ID'),
});

export const AddAnggotaRKAnggotaSchema = z.object({
  pegawaiIds: z.array(z.string().uuid('Invalid pegawai ID')).min(1, 'Minimal 1 anggota'),
});

const optionalSearchSchema = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() || undefined : value),
  z.string().max(100, 'Search is too long').optional(),
);

export const RKAnggotaListQuerySchema = z.object({
  proyekId: z.string().uuid('Invalid proyek ID').optional(),
  pegawaiId: z.string().uuid('Invalid pegawai ID').optional(),
  timId: z.string().uuid('Invalid tim ID').optional(),
  search: optionalSearchSchema,
  status: RKStatusEnum.optional(),
  page: z.coerce.number().int().min(1, 'Page must be greater than 0').optional().default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be greater than 0')
    .max(100, 'Limit must not exceed 100')
    .optional()
    .default(20),
});

export type CreateRKAnggotaInput = z.infer<typeof CreateRKAnggotaSchema>;
export type UpdateRKAnggotaInput = z.infer<typeof UpdateRKAnggotaSchema>;
export type AddAnggotaRKAnggotaInput = z.infer<typeof AddAnggotaRKAnggotaSchema>;
export type RKAnggotaListQueryInput = z.infer<typeof RKAnggotaListQuerySchema>;
