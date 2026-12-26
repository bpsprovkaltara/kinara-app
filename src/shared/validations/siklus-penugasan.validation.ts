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

/** Schema validasi untuk penjadwalan rilis siklus. */
export const scheduleReleaseSchema = z.object({
  /** ISO date-time string; harus lebih besar dari waktu sekarang (validasi di entity). */
  scheduledReleaseAt: z.string().datetime({
    message: 'Format harus ISO date-time (contoh: 2026-06-10T08:00:00Z)',
  }),
});

export const listSiklusSchema = z.object({
  timId: z.string().uuid().optional(),
  timIds: z
    .string()
    .optional()
    .transform((value) =>
      value
        ? value
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean)
        : undefined,
    )
    .pipe(z.array(z.string().uuid()).optional()),
  jenis: JenisSiklusEnum.optional(),
  status: StatusSiklusEnum.optional(),
  periodeKinerjaId: z.string().uuid().optional(),
});

/** Schema validasi untuk memastikan siklus mingguan minggu ini/depan ada dan dirilis. */
export const ensureWeeklySiklusSchema = z.object({
  timId: z.string().uuid(),
  minggu: z.enum(['INI', 'DEPAN']).default('INI'),
});
