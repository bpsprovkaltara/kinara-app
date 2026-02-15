/**
 * Validation Schemas: IKI Anggota
 *
 * Zod schemas for IKI Anggota (Indikator Kinerja Individu Anggota) data validation.
 */

import { z } from 'zod';

export const CreateIKIAnggotaSchema = z.object({
  rkAnggotaId: z.string().uuid('Invalid RK Anggota ID'),
  code: z.string().min(1, 'Code is required').max(50, 'Code is too long'),
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  bobot: z.number().min(0, 'Bobot must be at least 0').max(100, 'Bobot must be at most 100'),
  sortOrder: z.number().optional(),
});

export const UpdateIKIAnggotaSchema = z.object({
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  bobot: z.number().min(0, 'Bobot must be at least 0').max(100, 'Bobot must be at most 100'),
  sortOrder: z.number().optional(),
}).partial();

export const IKIAnggotaIdSchema = z.object({
  id: z.string().uuid('Invalid IKI Anggota ID'),
});

export type CreateIKIAnggotaInput = z.infer<typeof CreateIKIAnggotaSchema>;
export type UpdateIKIAnggotaInput = z.infer<typeof UpdateIKIAnggotaSchema>;
