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

export const CreateTaskItemSchema = z.object({
  rkAnggotaId: z.string().uuid("Invalid RK Anggota ID"),
  code: z.string().min(1, "Code is required").max(50, "Code is too long"),
  name: z.string().min(1, "Name is required").max(500, "Name is too long"),
  description: z.string().max(2000, "Description is too long").optional(),
  status: TaskItemStatusEnum.optional().default("TODO"),
  bobot: z.coerce.number().min(0).max(100).optional(),
  startDate: z.coerce.date().optional(),
  dueDate: z.coerce.date().optional(),
  sortOrder: z.number().optional(),
});

export const UpdateTaskItemSchema = z
  .object({
    name: z.string().min(1, "Name is required").max(500, "Name is too long"),
    description: z.string().max(2000, "Description is too long").optional(),
    status: TaskItemStatusEnum,
    bobot: z.coerce.number().min(0).max(100).optional(),
    startDate: z.coerce.date().optional(),
    dueDate: z.coerce.date().optional(),
    completedAt: z.coerce.date().optional(),
    sortOrder: z.number().optional(),
  })
  .partial();

export const TaskItemIdSchema = z.object({
  id: z.string().uuid("Invalid task item ID"),
});

export type CreateTaskItemInput = z.infer<typeof CreateTaskItemSchema>;
export type UpdateTaskItemInput = z.infer<typeof UpdateTaskItemSchema>;
