/**
 * Modul: Validasi Zod untuk endpoint Kirim Pelaksanaan ke KIPAPP (Spec #143).
 */

import { z } from 'zod';

const isoDateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal segmen harus berformat YYYY-MM-DD');

export const kipappKirimPrepareSchema = z.object({
  aktivitasId: z.string().trim().min(1, 'aktivitasId wajib diisi'),
});

export type KipappKirimPrepareInput = z.infer<typeof kipappKirimPrepareSchema>;

export const kipappKirimReceiptSchema = z
  .object({
    aktivitasId: z.string().trim().min(1, 'aktivitasId wajib diisi'),
    segmentStart: isoDateOnlySchema,
    segmentEnd: isoDateOnlySchema,
    payloadHash: z.string().trim().min(1, 'payloadHash wajib diisi').max(64),
    success: z.boolean(),
    externalId: z.string().trim().min(1).max(100).optional().nullable(),
    errorMessage: z.string().trim().max(1000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.segmentStart > data.segmentEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['segmentEnd'],
        message: 'segmentEnd tidak boleh lebih awal dari segmentStart',
      });
    }
    if (data.success && !data.externalId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['externalId'],
        message: 'externalId wajib diisi ketika segmen berhasil dikirim',
      });
    }
  });

export type KipappKirimReceiptInput = z.infer<typeof kipappKirimReceiptSchema>;
