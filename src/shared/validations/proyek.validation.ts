import { z } from 'zod';

export const ProyekStatusEnum = z.enum(['DRAFT', 'BERJALAN', 'SELESAI', 'DIBATALKAN']);

export const CreateProyekSchema = z.object({
  rkKetuaId: z.string().uuid('Invalid RK Ketua ID'),
  picId: z.string().uuid('Invalid PIC ID'),
  code: z
    .string()
    .min(1, 'Code is required')
    .max(50, 'Code is too long')
    .regex(/^PRY-\d{2,}$/, 'Code must match format PRY-XX (e.g., PRY-01)')
    .optional(),
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  status: ProyekStatusEnum.optional().default('DRAFT'),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  sortOrder: z.number().optional(),
});

export const UpdateProyekSchema = z.object({
  code: z
    .string()
    .min(1, 'Code is required')
    .max(50, 'Code is too long')
    .regex(/^PRY-\d{2,}$/, 'Code must match format PRY-XX (e.g., PRY-01)'),
  name: z.string().min(1, 'Name is required').max(500, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  status: ProyekStatusEnum,
  picId: z.string().uuid('Invalid PIC ID'),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  sortOrder: z.number().optional(),
}).partial();

export const ProyekIdSchema = z.object({
  id: z.string().uuid('Invalid proyek ID'),
});

export const AddAnggotaProyekSchema = z.object({
  pegawaiId: z.string().uuid('Invalid pegawai ID'),
  role: z.enum(['PIC', 'MEMBER']).optional().default('MEMBER'),
});

export type CreateProyekInput = z.infer<typeof CreateProyekSchema>;
export type UpdateProyekInput = z.infer<typeof UpdateProyekSchema>;
export type AddAnggotaProyekInput = z.infer<typeof AddAnggotaProyekSchema>;
