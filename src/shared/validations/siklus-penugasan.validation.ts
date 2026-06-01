/**
 * Modul: Validasi: siklus-penugasan.validation.ts
 * Tanggung jawab: Schema Zod input API untuk siklus penugasan (validasi).
 */

import { z } from 'zod';

export const JenisSiklusEnum = z.enum(['MINGGUAN', 'BULANAN']);
export const StatusSiklusEnum = z.enum(['DRAFT', 'DIRILIS', 'BERJALAN', 'DITUTUP']);

export const createSiklusSchema = z.object({
  timId: z.string().uuid(),
  periodeKinerjaId: z.string().uuid().optional().nullable(),
  jenis: JenisSiklusEnum,
  startDate: z.string(),
  endDate: z.string(),
  releaseDeadline: z.string().optional().nullable(),
});

export const closeSiklusSchema = z.object({
  catatanPenutupan: z.string().max(2000).optional(),
});

export const listSiklusSchema = z.object({
  timId: z.string().uuid().optional(),
  jenis: JenisSiklusEnum.optional(),
  status: StatusSiklusEnum.optional(),
  periodeKinerjaId: z.string().uuid().optional(),
});
