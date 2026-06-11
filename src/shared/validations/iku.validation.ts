/**
 * Validation Schemas: IKU (Indikator Kinerja Utama)
 *
 * Zod schemas for IKU data validation.
 */

import { z } from "zod";

export const CreateIKUSchema = z.object({
  periodeId: z.string().uuid("Invalid periode ID"),
  timId: z.string().uuid("Invalid tim ID").nullish(),
  code: z
    .string()
    .max(50, "Code must be at most 50 characters")
    .optional()
    .or(z.literal(""))
    .refine((val) => !val || /^IKU-\d{2,}$/.test(val), {
      message: "Code must match format IKU-XX (e.g., IKU-01)",
    }),
  name: z
    .string()
    .min(1, "Name is required")
    .max(500, "Name must be at most 500 characters"),
  description: z
    .string()
    .max(2000, "Description must be at most 2000 characters")
    .optional(),
  target: z
    .number()
    .min(0, "Target must be at least 0")
    .max(100, "Target cannot exceed 100"),
  sortOrder: z.number().optional(),
  unitKerjaId: z.string().uuid().optional(),
});

export const UpdateIKUSchema = z
  .object({
    timId: z.string().uuid("Invalid tim ID").nullable(),
    code: z
      .string()
      .max(50, "Code must be at most 50 characters")
      .optional()
      .or(z.literal(""))
      .refine((val) => !val || /^IKU-\d{2,}$/.test(val), {
        message: "Code must match format IKU-XX (e.g., IKU-01)",
      }),
    name: z
      .string()
      .min(1, "Name is required")
      .max(500, "Name must be at most 500 characters"),
    description: z
      .string()
      .max(2000, "Description must be at most 2000 characters")
      .nullable(),
    target: z
      .number()
      .min(0, "Target must be at least 0")
      .max(100, "Target cannot exceed 100"),
    sortOrder: z.number(),
  })
  .partial();

export const IKUIdSchema = z.object({
  id: z.string().uuid("Invalid IKU ID"),
});

export const IKUFilterSchema = z.object({
  periodeId: z.string().uuid().optional(),
  timId: z.string().uuid().optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateIKUInput = z.infer<typeof CreateIKUSchema>;
export type UpdateIKUInput = z.infer<typeof UpdateIKUSchema>;
export type IKUFilters = z.infer<typeof IKUFilterSchema>;
