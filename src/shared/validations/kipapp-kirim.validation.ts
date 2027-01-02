/**
 * Modul: Validasi Zod untuk Kirim Pelaksanaan ke KIPAPP (spec #223).
 */

import { z } from 'zod';

const id = z.string().uuid('ID tidak valid');
const tanggal = z.string().date('Tanggal harus berformat YYYY-MM-DD');

export const kipappKirimPrepareSchema = z.object({
  aktivitasIds: z.array(id).min(1).max(100),
});

export const kipappKirimReceiptSchema = z
  .object({
    aktivitasId: id,
    rkSkpId: id,
    segmentStart: tanggal,
    segmentEnd: tanggal,
    payloadHash: z.string().regex(/^[0-9a-f]{64}$/, 'payloadHash tidak valid'),
    hasil: z.enum(['terkirim', 'gagal', 'perlu_dicek']),
    /** Pelaksanaan yang tersimpan; bila belum berhasil, yang hendak diubah. Kosong berarti membuat baru. */
    externalId: z.string().trim().min(1).max(100).nullish(),
    pesan: z.string().trim().max(1000).nullish(),
  })
  .refine((data) => data.hasil !== 'terkirim' || data.externalId, {
    path: ['externalId'],
    message: 'externalId wajib diisi bila Pelaksanaan terkirim',
  });

export type KipappKirimReceiptInput = z.infer<typeof kipappKirimReceiptSchema>;

export const isianKirimSchema = z
  .object({
    siapKirim: z.boolean(),
    capaian: z.string().trim().max(2000).nullable(),
    progres: z.number().int().min(0).max(100),
    masukCapaianSkp: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Tidak ada yang diubah');

export type IsianKirimInput = z.infer<typeof isianKirimSchema>;

export const pilihRkSkpSchema = z.object({
  tahun: z.number().int().min(2000).max(2100),
  triwulan: z.number().int().min(1).max(4),
  /** `null` melepas tautan atau pasangan triwulan itu. */
  rkSkpId: id.nullable(),
});

export const pasanganRkSchema = z.object({ rkSkpId: id, rkAnggotaId: id.nullable() });
