/**
 * Modul: Validasi: kipapp-skp.validation.ts
 * Tanggung jawab: Schema Zod Sinkron SKP milik sendiri. Payload berasal dari ekstensi di
 * peramban pegawai, jadi ukuran dan bentuknya dibatasi di sini.
 */

import { z } from 'zod';

const kipappId = z.string().trim().min(1).max(100);
const teks = z.string().trim().min(1).max(5000);
const nip = z
  .string()
  .max(30)
  .nullable()
  .transform((value) => value?.replace(/\s+/g, '') || null);
const tahun = z.number().int().min(2000).max(2100);

const rkSchema = z.object({
  rkId: kipappId,
  jenis: z.enum(['UTAMA', 'TAMBAHAN']),
  nama: teks,
  rkAtasan: teks.nullable(),
  kipappTimId: kipappId.nullable(),
  namaTim: teks.nullable(),
  jumlahCapaian: z.number().int().min(0).max(1_000_000).nullable(),
  jumlahBuktiDukung: z.number().int().min(0).max(1_000_000),
  nip,
  nipBps: nip,
  iki: z.array(z.object({ ikiId: kipappId, teks })).max(50),
});

export const sinkronSkpSchema = z.object({
  tahun,
  skp: z
    .array(
      z.object({
        skpId: kipappId,
        triwulan: z.number().int().min(1).max(4),
        status: z.string().trim().min(1).max(100),
        pelaksanaanDikirim: z.array(kipappId).max(5000),
        nip,
        nipBps: nip,
        rk: z.array(rkSchema).max(100),
      }),
    )
    .max(12),
});

export const skpSayaQuerySchema = z.object({ tahun: z.coerce.number().pipe(tahun) });

export type SinkronSkpInput = z.infer<typeof sinkronSkpSchema>;
