/**
 * Validation Schemas: Task Item
 *
 * Zod schemas for Task Item data validation.
 */

import { z } from "zod";

export const TaskItemStatusEnum = z.enum([
  "TODO",
  "IN_PROGRESS",
  "DONE",
  "BLOCKED",
]);

export const JenisTaskItemEnum = z.enum([
  "LAPORAN",
  "PRESENTASI",
  "RAPAT_KOORDINASI",
  "DOKUMEN_ADMINISTRASI",
  "PENGAWASAN_LAPANGAN",
]);

export const SatuanTargetEnum = z.enum([
  "DOKUMEN",
  "KEGIATAN",
  "LAPORAN",
  "ORANG",
]);

export const createTaskItemSchema = z.object({
  rkAnggotaId: z.string().uuid("Invalid RK Anggota ID"),
  code: z
    .string()
    .max(50, "Code is too long")
    .refine(
      (val) => val === "" || /^TSK-\d{2,}$/.test(val),
      "Code must match format TSK-XX (e.g., TSK-01)"
    )
    .optional()
    .transform((val) => (val === "" ? undefined : val)),
  name: z.string().min(1, "Name is required").max(500, "Name is too long"),
  description: z.string().max(2000, "Description is too long").optional(),
  status: TaskItemStatusEnum.optional().default("TODO"),
  jenisTask: JenisTaskItemEnum.optional(),
  jumlahTarget: z.coerce.number().min(0).optional(),
  satuanTarget: SatuanTargetEnum.optional(),
  buktiUrl: z.string().url("URL tidak valid").max(2000).optional().or(z.literal("")).transform((val) => (val === "" ? undefined : val)),
  buktiFilePath: z.string().max(500).optional(),
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
  sortOrder: z.number().optional(),
});

export const updateTaskItemSchema = z
  .object({
    code: z
      .string()
      .max(50, "Code is too long")
      .refine(
        (val) => !val || /^TSK-\d{2,}$/.test(val),
        "Code must match format TSK-XX (e.g., TSK-01)"
      )
      .optional(),
    name: z.string().min(1, "Name is required").max(500, "Name is too long"),
    description: z.string().max(2000, "Description is too long").optional(),
    status: TaskItemStatusEnum,
    jenisTask: JenisTaskItemEnum.optional(),
    jumlahTarget: z.coerce.number().min(0).optional(),
    satuanTarget: SatuanTargetEnum.optional(),
    buktiUrl: z.string().url("URL tidak valid").max(2000).optional().or(z.literal("")).transform((val) => (val === "" ? undefined : val)),
    buktiFilePath: z.string().max(500).optional(),
    startDate: z.string().optional(),
    dueDate: z.string().optional(),
    completedAt: z.string().optional(),
    sortOrder: z.number().optional(),
  })
  .partial();

export const TaskItemIdSchema = z.object({
  id: z.string().uuid("Invalid task item ID"),
});

export const bulkCreateTaskItemSchema = z.object({
  tasks: z
    .array(createTaskItemSchema)
    .min(1, "At least one task is required")
    .max(50, "Maximum 50 tasks per bulk operation"),
});

export type CreateTaskItemInput = z.infer<typeof createTaskItemSchema>;
export type UpdateTaskItemInput = z.infer<typeof updateTaskItemSchema>;
export type BulkCreateTaskItemInput = z.infer<typeof bulkCreateTaskItemSchema>;
