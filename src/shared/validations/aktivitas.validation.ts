/**
 * Modul: Validasi: aktivitas.validation.ts
 * Tanggung jawab: Schema Zod input API untuk aktivitas (validasi).
 */

import { z } from 'zod';
import { STATUS_TAUTAN } from '@/core/services/aktivitas-status-tautan';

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

/** Kode aktivitas tertaut: AKT-XX. Kode aktivitas belum tertaut (M2): CTT-XXXX. */
const AKTIVITAS_CODE_PATTERN = /^AKT-\d{2,}$/;
const CATATAN_CODE_PATTERN = /^CTT-\d{4,}$/;

/** Kode AKT- saja — dipakai alur yang selalu tertaut (delegasi, bulk). */
const aktivitasCodeSchema = z
  .string()
  .max(50)
  .refine((v) => v === '' || AKTIVITAS_CODE_PATTERN.test(v), 'Code harus berformat AKT-XX')
  .optional()
  .transform((v) => (v === '' ? undefined : v));

/** Nilai keadaan tautan; disalin dari core (test menjaga keduanya tetap sinkron). */
export const StatusTautanEnum = z.enum(STATUS_TAUTAN);

export const createAktivitasBaseSchema = z.object({
  // Kosong = aktivitas belum tertaut (catatan draf, M2).
  rkAnggotaId: z.string().uuid('Invalid RK Anggota ID').optional().nullable(),
  // Pemilik; default aktor. Pegawai lain hanya Kepala/Bagian Umum (ditegakkan policy, bukan Zod).
  pegawaiId: z.string().uuid('Invalid Pegawai ID').optional().nullable(),
  kegiatanId: z.string().uuid('Invalid Kegiatan ID').optional().nullable(),
  siklusId: z.string().uuid('Invalid Siklus ID').optional().nullable(),
  kategoriPekerjaanId: z.string().uuid('Invalid Kategori Pekerjaan ID').optional().nullable(),
  code: z
    .string()
    .max(50)
    .refine(
      (v) => v === '' || AKTIVITAS_CODE_PATTERN.test(v) || CATATAN_CODE_PATTERN.test(v),
      'Code harus berformat AKT-XX atau CTT-XXXX',
    )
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

export const createAktivitasSchema = createAktivitasBaseSchema.superRefine((data, ctx) => {
  if (data.rkAnggotaId) {
    if (data.code && !AKTIVITAS_CODE_PATTERN.test(data.code)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['code'], message: 'Code harus berformat AKT-XX' });
    }
    return;
  }
  // Aktivitas belum tertaut = catatan draf (M2 §3.3): tanpa Kegiatan/siklus.
  if (data.kegiatanId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['kegiatanId'],
      message: 'Aktivitas belum tertaut tidak boleh memiliki Kegiatan',
    });
  }
  if (data.siklusId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['siklusId'],
      message: 'Aktivitas belum tertaut tidak boleh masuk siklus penugasan',
    });
  }
  if (data.code && !CATATAN_CODE_PATTERN.test(data.code)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['code'],
      message: 'Code aktivitas belum tertaut harus berformat CTT-XXXX',
    });
  }
});

export const updateAktivitasSchema = z
  .object({
    code: z
      .string()
      .max(50)
      .refine(
        (v) => !v || AKTIVITAS_CODE_PATTERN.test(v) || CATATAN_CODE_PATTERN.test(v),
        'Code harus berformat AKT-XX atau CTT-XXXX',
      )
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

/** Body tempelan pertama: hanya RK tujuan. Kegiatan dan siklus diisi lewat alur yang sudah ada. */
export const tautkanAktivitasSchema = z.object({
  rkAnggotaId: z.string().uuid('Invalid RK Anggota ID'),
});

export const AktivitasListQuerySchema = z.object({
  rkAnggotaId: z.string().uuid('Invalid RK Anggota ID').optional(),
  kegiatanId: z.string().uuid('Invalid Kegiatan ID').optional(),
  pegawaiId: z.string().uuid('Invalid Pegawai ID').optional(),
  timId: z.string().uuid('Invalid Tim ID').optional(),
  siklusId: z.string().uuid('Invalid Siklus ID').optional(),
  status: AktivitasStatusEnum.optional(),
  search: z.string().trim().min(1).max(100).optional(),
  // Daftar dipisah koma; undefined = default repository (TERTAUT + PERLU_TAUTAN_ULANG).
  statusTautan: z
    .string()
    .optional()
    .transform((v) =>
      v === undefined ? undefined : v.split(',').map((s) => s.trim()).filter(Boolean),
    )
    .pipe(z.array(StatusTautanEnum).min(1, 'statusTautan tidak boleh kosong').optional()),
  includeStatusCounts: z.enum(['true', 'false']).optional().transform((v) => (v === undefined ? undefined : v === 'true')),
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
    .array(
      createAktivitasBaseSchema
        .omit({ pegawaiId: true })
        .extend({ rkAnggotaId: z.string().uuid('Invalid RK Anggota ID'), code: aktivitasCodeSchema }),
    )
    .min(1, 'At least one task is required')
    .max(50, 'Maximum 50 per bulk operation'),
});

/**
 * Skema per-item untuk delegasi tugas dari ketua ke anggota.
 * Diperluas dari createAktivitasSchema dengan tambahan siklusId dan kategoriPekerjaanId.
 * Target boleh berupa RK Anggota yang sudah ada atau pegawai aktif yang akan
 * dibuatkan RK Anggota otomatis oleh endpoint bulk.
 */
export const delegasiAktivitasItemSchema = createAktivitasBaseSchema
  .omit({ rkAnggotaId: true, pegawaiId: true })
  .extend({
    code: aktivitasCodeSchema,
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

export type CreateAktivitasInput = z.infer<typeof createAktivitasSchema>;
export type UpdateAktivitasInput = z.infer<typeof updateAktivitasSchema>;
export type BulkCreateAktivitasInput = z.infer<typeof bulkCreateAktivitasSchema>;
export type AktivitasListQueryInput = z.infer<typeof AktivitasListQuerySchema>;
export type BulkDelegasiInput = z.infer<typeof bulkDelegasiSchema>;
