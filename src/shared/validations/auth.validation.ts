/**
 * Modul: Validasi: auth.validation.ts
 * Tanggung jawab: Schema Zod input API untuk auth (validasi).
 */

import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Email wajib diisi").email("Format email tidak valid").max(254, "Email terlalu panjang"),
  password: z.string().min(1, "Password wajib diisi").min(6, "Password minimal 6 karakter").max(128, "Password terlalu panjang"),
}).strict();

export type LoginFormValues = z.infer<typeof loginSchema>;
