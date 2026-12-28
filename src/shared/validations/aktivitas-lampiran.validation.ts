/**
 * Modul: Validasi: aktivitas-lampiran.validation.ts
 * Tanggung jawab: Schema Zod input API untuk aktivitas lampiran (validasi).
 */

import { z } from 'zod';
import { JenisBahan } from '@/infrastructure/database/prisma/generated-client';
import { AKTIVITAS_NILAI_RANGE_VALUES } from '@/shared/constants/task.constants';

export const JenisBahanEnum = z.nativeEnum(JenisBahan);

export const createLampiranSchema = z
  .object({
    jenis: JenisBahanEnum,
    judul: z.string().min(1).max(500),
    url: z
      .string()
      .url()
      .max(2000)
      // Hanya izinkan protokol http/https — blokir javascript:, data:, vbscript:, dll.
      .refine(
        (v) => { try { const p = new URL(v).protocol; return p === 'http:' || p === 'https:'; } catch { return false; } },
        { message: 'URL harus menggunakan protokol http atau https' },
      )
      .optional()
      .or(z.literal('')),
    filePath: z.string().max(500).optional(),
    originalFileName: z.string().max(255).optional(),
    mimeType: z.string().max(100).optional(),
    sizeBytes: z.coerce.number().int().positive().optional(),
    /** GDRIVE: staged upload dipindah ke Google Drive pegawai; wajib untuk berkas bila integrasi Drive hidup. */
    storage: z.enum(['LOCAL', 'GDRIVE']).optional(),
  })
  .refine((d) => !!(d.url || d.filePath), 'Lampiran harus berupa file atau URL')
  .refine((d) => d.storage !== 'GDRIVE' || !!d.filePath, {
    message: 'Penyimpanan Google Drive hanya untuk berkas yang diunggah',
    path: ['storage'],
  });

export const rejectLampiranSchema = z.object({
  catatanRevisi: z.string().min(1).max(2000),
});

export const proposeAktivitasSchema = z.object({
  rkAnggotaId: z.string().uuid(),
  kegiatanId: z.string().uuid().optional().nullable(),
  siklusId: z.string().uuid().optional().nullable(),
  kategoriPekerjaanId: z.string().uuid().optional().nullable(),
  name: z.string().min(1).max(500),
  description: z.string().max(2000).optional(),
  dueDate: z.string().optional(),
  tipePeriode: z.enum(['PERIODIK', 'LINTAS_PERIODE']).optional().default('PERIODIK'),
  jumlahTarget: z.coerce.number().min(0).optional(),
  satuanTarget: z.enum(['DOKUMEN', 'KEGIATAN', 'LAPORAN', 'ORANG']).optional(),
});

export const rejectProposalSchema = z.object({
  rejectionReason: z.string().min(1).max(2000),
});

export const verifyAktivitasSchema = z.object({
  rentangNilai: z.enum(AKTIVITAS_NILAI_RANGE_VALUES).optional(),
});
