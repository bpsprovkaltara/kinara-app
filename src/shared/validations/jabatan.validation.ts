/**
 * Modul: Validasi: jabatan.validation.ts
 * Tanggung jawab: Schema Zod input API untuk jabatan (validasi).
 */

import { z } from 'zod';
import { JenisJabatanEnum } from './pegawai.validation';

export const KategoriJabatanEnum = z.enum([
  'STRUKTURAL',
  'FUNGSIONAL_AHLI',
  'FUNGSIONAL_TERAMPIL',
  'PELAKSANA',
  'PIMPINAN',
]);

export const CreateJabatanSchema = z.object({
  kipappJabatanId: z.string().max(100).optional(),
  nama: z.string().min(1).max(300),
  jenisJabatan: JenisJabatanEnum,
  kategori: KategoriJabatanEnum.optional(),
  rumpun: z.string().max(100).optional(),
  jenjang: z.string().max(50).optional(),
  kelasJabatan: z.coerce.number().int().optional(),
  eselon: z.string().max(20).optional(),
  isActive: z.boolean().optional(),
});

export const UpdateJabatanSchema = CreateJabatanSchema.partial();

export const JabatanListQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  jenisJabatan: JenisJabatanEnum.optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

export type CreateJabatanInput = z.infer<typeof CreateJabatanSchema>;
export type UpdateJabatanInput = z.infer<typeof UpdateJabatanSchema>;
export type JabatanListQueryInput = z.infer<typeof JabatanListQuerySchema>;
