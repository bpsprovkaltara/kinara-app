/**
 * Modul: Validasi: aktivitas.validation.ts
 * Tanggung jawab: Schema Zod input API untuk aktivitas (validasi).
 */

import { z } from 'zod';

export const AktivitasStatusEnum = z.enum([
  'TODO',
  'IN_PROGRESS',
  'REVIEW',
  'REVISI',
  'DONE',
  'BLOCKED',
]);

export const JenisAktivitasEnum = z.enum([
  'LAPORAN',
  'PRESENTASI',
  'RAPAT_KOORDINASI',
  'DOKUMEN_ADMINISTRASI',
  'PENGAWASAN_LAPANGAN',
]);

export const SatuanTargetEnum = z.enum(['DOKUMEN', 'KEGIATAN', 'LAPORAN', 'ORANG']);

export const createAktivitasSchema = z
  .object({
    rkAnggotaId: z.string().uuid('Invalid RK Anggota ID'),
    kegiatanId: z.string().uuid('Invalid Kegiatan ID').optional().nullable(),
    code: z
      .string()
      .max(50)
      .refine((v) => v === '' || /^AKT-\d{2,}$/.test(v), 'Code harus berformat AKT-XX')
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    name: z.string().min(1).max(500),
    description: z.string().max(2000).optional(),
    status: AktivitasStatusEnum.optional().default('TODO'),
    jenisAktivitas: JenisAktivitasEnum.optional(),
    jumlahTarget: z.coerce.number().min(0).optional(),
    satuanTarget: SatuanTargetEnum.optional(),
    buktiUrl: z
      .string()
      .url('URL tidak valid')
      .max(2000)
      .optional()
      .or(z.literal(''))
      .transform((v) => (v === '' ? undefined : v)),
    buktiFilePath: z.string().max(500).optional(),
    startDate: z.string().optional(),
    dueDate: z.string().optional(),
    sortOrder: z.number().optional(),
  });

export const updateAktivitasSchema = z
  .object({
    code: z
      .string()
      .max(50)
      .refine((v) => !v || /^AKT-\d{2,}$/.test(v), 'Code harus berformat AKT-XX')
      .optional(),
    name: z.string().min(1).max(500),
    description: z.string().max(2000).optional(),
    status: AktivitasStatusEnum,
    jenisAktivitas: JenisAktivitasEnum.nullable().optional(),
    jumlahTarget: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v === null ? null : Number(v)),
      z.number().min(0).nullable().optional(),
    ),
    satuanTarget: SatuanTargetEnum.nullable().optional(),
    buktiUrl: z
      .string()
      .url('URL tidak valid')
      .max(2000)
      .optional()
      .or(z.literal(''))
      .transform((v) => (v === '' ? undefined : v)),
    buktiFilePath: z.string().max(500).optional(),
    startDate: z
      .string()
      .optional()
      .nullable()
      .transform((v): string | null | undefined => (v === '' || v === null ? null : v)),
    dueDate: z
      .string()
      .optional()
      .nullable()
      .transform((v): string | null | undefined => (v === '' || v === null ? null : v)),
    completedAt: z
      .string()
      .optional()
      .nullable()
      .transform((v): string | null | undefined => (v === '' || v === null ? null : v)),
    sortOrder: z.number().optional(),
    kegiatanId: z.string().uuid().optional().nullable(),
  })
  .partial();

export const AktivitasIdSchema = z.object({
  id: z.string().uuid('Invalid aktivitas ID'),
});

export const AktivitasListQuerySchema = z.object({
  rkAnggotaId: z.string().uuid('Invalid RK Anggota ID').optional(),
  kegiatanId: z.string().uuid('Invalid Kegiatan ID').optional(),
  status: AktivitasStatusEnum.optional(),
  page: z.coerce.number().int().min(1, 'Page must be greater than 0').optional().default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be greater than 0')
    .max(100, 'Limit must not exceed 100')
    .optional()
    .default(20),
});

export const bulkCreateAktivitasSchema = z.object({
  tasks: z
    .array(createAktivitasSchema)
    .min(1, 'At least one task is required')
    .max(50, 'Maximum 50 per bulk operation'),
});

export type CreateAktivitasInput = z.infer<typeof createAktivitasSchema>;
export type UpdateAktivitasInput = z.infer<typeof updateAktivitasSchema>;
export type BulkCreateAktivitasInput = z.infer<typeof bulkCreateAktivitasSchema>;
export type AktivitasListQueryInput = z.infer<typeof AktivitasListQuerySchema>;
