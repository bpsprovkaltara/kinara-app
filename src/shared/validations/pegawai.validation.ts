/**
 * Validation Schemas: Pegawai
 *
 * Zod schemas for Pegawai data validation.
 */

import { z } from 'zod';
import { isValidJabatan, isValidGolongan } from '../constants/pegawai.constants';

export const CreatePegawaiSchema = z
  .object({
    unitKerjaId: z.string().uuid('Invalid unit kerja ID'),
    role: z.enum(['PPK', 'ADMIN_HR', 'ATASAN', 'PEGAWAI', 'AUDITOR']).optional().default('PEGAWAI'),
    email: z.string().email('Format email tidak valid'),
    password: z
      .string()
      .min(8, 'Password minimal 8 karakter')
      .regex(/[A-Z]/, 'Password harus mengandung huruf besar')
      .regex(/[a-z]/, 'Password harus mengandung huruf kecil')
      .regex(/[0-9]/, 'Password harus mengandung angka')
      .regex(/[^A-Za-z0-9]/, 'Password harus mengandung karakter spesial'),
    nip: z
      .string()
      .length(18, 'NIP harus 18 digit')
      .regex(/^\d+$/, 'NIP hanya boleh berisi angka'),
    nipBps: z
      .string()
      .length(9, 'NIP BPS harus 9 digit')
      .regex(/^\d+$/, 'NIP BPS hanya boleh berisi angka')
      .optional(),
    namaLengkap: z.string().min(1, 'Nama lengkap wajib diisi').max(200, 'Nama terlalu panjang'),
    nomorHp: z
      .string()
      .min(10, 'Nomor HP minimal 10 digit')
      .max(15, 'Nomor HP maksimal 15 digit')
      .regex(/^[0-9+\-\s()]+$/, 'Format nomor HP tidak valid')
      .optional(),
    jenisJabatan: z.enum(['JPT', 'ADMINISTRATOR', 'PENGAWAS', 'PELAKSANA', 'FUNGSIONAL'], {
      errorMap: () => ({ message: 'Jenis jabatan tidak valid' }),
    }),
    jabatan: z.string().min(1, 'Jabatan wajib diisi').max(200, 'Jabatan terlalu panjang'),
    golongan: z.string().min(1, 'Golongan wajib diisi').max(20, 'Golongan terlalu panjang'),
    eselon: z.string().max(20).optional(),
    atasanId: z.string().uuid('Invalid atasan ID').optional(),
    tanggalMasuk: z.coerce.date({ errorMap: () => ({ message: 'Tanggal masuk tidak valid' }) }),
    status: z.enum(['AKTIF', 'CUTI', 'PENSIUN', 'PINDAH', 'NON_AKTIF']).optional(),
    foto: z.string().url('URL foto tidak valid').optional(),
  })
  .refine(
    (data) => {
      return isValidJabatan(data.jenisJabatan, data.jabatan);
    },
    {
      message: 'Jabatan tidak sesuai dengan jenis jabatan',
      path: ['jabatan'],
    }
  )
  .refine(
    (data) => {
      return isValidGolongan(data.jenisJabatan, data.golongan);
    },
    {
      message: 'Golongan tidak sesuai dengan jenis jabatan',
      path: ['golongan'],
    }
  );

export const UpdatePegawaiSchema = z
  .object({
    unitKerjaId: z.string().uuid('Invalid unit kerja ID'),
    role: z.enum(['PPK', 'ADMIN_HR', 'ATASAN', 'PEGAWAI', 'AUDITOR']),
    nipBps: z
      .string()
      .length(9, 'NIP BPS harus 9 digit')
      .regex(/^\d+$/, 'NIP BPS hanya boleh berisi angka')
      .optional(),
    namaLengkap: z.string().min(1, 'Nama lengkap wajib diisi').max(200, 'Nama terlalu panjang'),
    nomorHp: z
      .string()
      .min(10, 'Nomor HP minimal 10 digit')
      .max(15, 'Nomor HP maksimal 15 digit')
      .regex(/^[0-9+\-\s()]+$/, 'Format nomor HP tidak valid')
      .optional(),
    jenisJabatan: z.enum(['JPT', 'ADMINISTRATOR', 'PENGAWAS', 'PELAKSANA', 'FUNGSIONAL']),
    jabatan: z.string().min(1, 'Jabatan wajib diisi').max(200, 'Jabatan terlalu panjang'),
    golongan: z.string().min(1, 'Golongan wajib diisi').max(20),
    eselon: z.string().max(20).optional(),
    atasanId: z.string().uuid().nullable().optional(),
    tanggalMasuk: z.coerce.date(),
    status: z.enum(['AKTIF', 'CUTI', 'PENSIUN', 'PINDAH', 'NON_AKTIF']),
    foto: z.string().url().optional(),
  })
  .refine(
    (data) => {
      return isValidJabatan(data.jenisJabatan, data.jabatan);
    },
    {
      message: 'Jabatan tidak sesuai dengan jenis jabatan',
      path: ['jabatan'],
    }
  )
  .refine(
    (data) => {
      return isValidGolongan(data.jenisJabatan, data.golongan);
    },
    {
      message: 'Golongan tidak sesuai dengan jenis jabatan',
      path: ['golongan'],
    }
  );

export const PegawaiIdSchema = z.object({
  id: z.string().uuid('Invalid Pegawai ID'),
});

export const PegawaiFilterSchema = z.object({
  unitKerjaId: z.string().uuid().optional(),
  status: z.string().optional(),
  jenisJabatan: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const passwordSchema = z
  .string()
  .min(8, 'Password minimal 8 karakter')
  .regex(/[A-Z]/, 'Password harus mengandung huruf besar')
  .regex(/[a-z]/, 'Password harus mengandung huruf kecil')
  .regex(/[0-9]/, 'Password harus mengandung angka')
  .regex(/[^A-Za-z0-9]/, 'Password harus mengandung karakter spesial');

export const ResetPasswordSchema = z.object({
  newPassword: passwordSchema,
});

export const ToggleActiveSchema = z.object({
  isActive: z.boolean(),
});

export type CreatePegawaiInput = z.infer<typeof CreatePegawaiSchema>;
export type UpdatePegawaiInput = z.infer<typeof UpdatePegawaiSchema>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;
