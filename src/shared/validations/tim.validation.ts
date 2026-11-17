/**
 * Validation Schemas: Tim
 *
 * Zod schemas for tim (team) data validation.
 */

import { z } from 'zod';

export const CreateTimSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name is too long'),
  description: z.string().max(1000, 'Description is too long').optional(),
  isActive: z.boolean().optional().default(true),
  ikuIds: z.array(z.string().uuid('Invalid IKU ID')).min(1, 'Minimal pilih 1 IKU'),
  ketuaPegawaiId: z.string().uuid('Invalid ketua pegawai ID'),
});

export const UpdateTimSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional(),
  isActive: z.boolean().optional(),
  ikuIds: z.array(z.string().uuid()).optional(),
});

export const AddAnggotaTimSchema = z.object({
  pegawaiId: z.string().uuid('Invalid pegawai ID'),
  isKetua: z.boolean().optional().default(false),
});

export const UpdateAnggotaTimSchema = z.object({
  isKetua: z.boolean(),
});

// PATCH /tim/:id/anggota/:anggotaId/status (issue #54): ubah status lapangan
// + catatan. catatan opsional, boleh dikosongkan (null) saat kembali ke SESUAI.
export const UpdateAnggotaTimStatusSchema = z.object({
  status: z.enum(['SESUAI', 'TIDAK_AKTIF']),
  catatan: z.string().max(1000, 'Catatan terlalu panjang').nullable().optional(),
});

export const TimIdSchema = z.object({
  id: z.string().uuid('Invalid tim ID'),
});

// Query GET /tim/:id/anggota (issue #52): `riwayat=true` beralih dari daftar
// anggota aktif ke riwayat anggota yang sudah keluar. Pola enum string yang
// sama dengan `TimListQuerySchema.isActive`.
export const AnggotaTimListQuerySchema = z.object({
  riwayat: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

export const TimListQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  ketuaPegawaiId: z.string().uuid('Invalid ketua pegawai ID').optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateTimInput = z.infer<typeof CreateTimSchema>;
export type UpdateTimInput = z.infer<typeof UpdateTimSchema>;
export type AddAnggotaTimInput = z.infer<typeof AddAnggotaTimSchema>;
export type UpdateAnggotaTimInput = z.infer<typeof UpdateAnggotaTimSchema>;
export type UpdateAnggotaTimStatusInput = z.infer<typeof UpdateAnggotaTimStatusSchema>;
export type TimListQueryInput = z.infer<typeof TimListQuerySchema>;
