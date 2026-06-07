/**
 * Modul: Validasi: laporan-bulanan.validation.ts
 * Tanggung jawab: Schema Zod input API untuk laporan bulanan (validasi).
 *
 * Aturan:
 *   - scope TIM wajib timId.
 *   - scope PEGAWAI wajib pegawaiId.
 *   - bulan antara 1–12.
 */

import { z } from 'zod';

export const LaporanScopeEnum = z.enum(['TIM', 'PEGAWAI']);
export const LaporanStatusEnum = z.enum(['DRAFT', 'FINAL']);

/** Schema untuk generate/regenerate laporan bulanan. */
export const GenerateLaporanBulananSchema = z
  .object({
    scope: LaporanScopeEnum,
    timId: z.string().uuid().optional().nullable(),
    pegawaiId: z.string().uuid().optional().nullable(),
    tahun: z.coerce.number().int().min(2020).max(2100),
    bulan: z.coerce.number().int().min(1).max(12),
    periodeKinerjaId: z.string().uuid().optional().nullable(),
    siklusPenugasanId: z.string().uuid().optional().nullable(),
  })
  .refine(
    (data) => data.scope !== 'TIM' || !!data.timId,
    { message: 'timId wajib diisi untuk scope TIM', path: ['timId'] },
  )
  .refine(
    (data) => data.scope !== 'PEGAWAI' || !!data.pegawaiId,
    { message: 'pegawaiId wajib diisi untuk scope PEGAWAI', path: ['pegawaiId'] },
  );

/** Schema untuk filter/listing laporan bulanan. */
export const LaporanBulananListQuerySchema = z.object({
  scope: LaporanScopeEnum.optional(),
  timId: z.string().uuid().optional(),
  pegawaiId: z.string().uuid().optional(),
  tahun: z.coerce.number().int().min(2020).max(2100).optional(),
  bulan: z.coerce.number().int().min(1).max(12).optional(),
  periodeKinerjaId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type GenerateLaporanBulananInput = z.infer<typeof GenerateLaporanBulananSchema>;
export type LaporanBulananListQuery = z.infer<typeof LaporanBulananListQuerySchema>;
