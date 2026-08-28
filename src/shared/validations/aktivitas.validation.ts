/**
 * Modul: Validasi: aktivitas.validation.ts
 * Tanggung jawab: Schema Zod input API untuk aktivitas (validasi).
 */

import { z } from 'zod';

export const AktivitasStatusEnum = z.enum([
  'TODO',
  'IN_PROGRESS',
  'REVIEW',
  'REVIEWED',
  'REVISI',
  'DONE',
  'BLOCKED',
]);

export const updateAktivitasQuickStatusSchema = z
  .object({
    status: z.enum(['TODO', 'IN_PROGRESS', 'BLOCKED']),
  })
  .strict();

const CreatableAktivitasStatusEnum = AktivitasStatusEnum.refine(
  (status) => !['DONE', 'REVIEW', 'REVIEWED'].includes(status),
  'Status DONE, REVIEW, dan REVIEWED harus melalui endpoint workflow',
);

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
    siklusId: z.string().uuid('Invalid Siklus ID').optional().nullable(),
    kategoriPekerjaanId: z.string().uuid('Invalid Kategori Pekerjaan ID').optional().nullable(),
    code: z
      .string()
      .max(50)
      .refine((v) => v === '' || /^AKT-\d{2,}$/.test(v), 'Code harus berformat AKT-XX')
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    name: z.string().min(1).max(500),
    description: z.string().max(2000).optional(),
    status: CreatableAktivitasStatusEnum.optional().default('TODO'),
    output: JenisAktivitasEnum.optional(),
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
    output: JenisAktivitasEnum.nullable().optional(),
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
  pegawaiId: z.string().uuid('Invalid Pegawai ID').optional(),
  timId: z.string().uuid('Invalid Tim ID').optional(),
  siklusId: z.string().uuid('Invalid Siklus ID').optional(),
  status: AktivitasStatusEnum.optional(),
  search: z.string().trim().min(1).max(100).optional(),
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

/**
 * Skema per-item untuk delegasi tugas dari ketua ke anggota.
 * Diperluas dari createAktivitasSchema dengan tambahan siklusId dan kategoriPekerjaanId.
 * Target boleh berupa RK Anggota yang sudah ada atau pegawai aktif yang akan
 * dibuatkan RK Anggota otomatis oleh endpoint bulk.
 */
export const delegasiAktivitasItemSchema = createAktivitasSchema
  .omit({ rkAnggotaId: true })
  .extend({
    rkAnggotaId: z.string().uuid('Invalid RK Anggota ID').optional(),
    pegawaiId: z.string().uuid('Invalid Pegawai ID').optional(),
    siklusId: z.string().uuid().optional().nullable(),
    kategoriPekerjaanId: z.string().uuid().optional().nullable(),
  })
  .refine((data) => !!data.rkAnggotaId || !!data.pegawaiId, {
    message: 'Pilih RK Anggota atau pegawai tujuan',
    path: ['rkAnggotaId'],
  });

/** Skema bulk delegasi: array min 1, maks 200 tugas per operasi. */
export const bulkDelegasiSchema = z.object({
  tasks: z
    .array(delegasiAktivitasItemSchema)
    .min(1, 'Minimal satu tugas')
    .max(200, 'Maksimal 200 per operasi'),
});

/** Skema body approve-proposal: siklusId opsional, harus UUID bila diisi. */
export const ApproveAktivitasProposalSchema = z.object({
  siklusId: z.string().uuid('Invalid Siklus ID').optional(),
});

export type CreateAktivitasInput = z.infer<typeof createAktivitasSchema>;
export type UpdateAktivitasInput = z.infer<typeof updateAktivitasSchema>;
export type BulkCreateAktivitasInput = z.infer<typeof bulkCreateAktivitasSchema>;
export type AktivitasListQueryInput = z.infer<typeof AktivitasListQuerySchema>;
export type BulkDelegasiInput = z.infer<typeof bulkDelegasiSchema>;
