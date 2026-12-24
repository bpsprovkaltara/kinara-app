/**
 * Validation Schemas: Pegawai
 *
 * Zod schemas for Pegawai data validation with clear separation
 * between strict backend execution and loose frontend form handling.
 */

import { z } from "zod";
import { phoneSchema } from "./phone.validation";
import { isValidJabatan, isValidGolongan } from "../constants/pegawai.constants";
import { ORGANIZATION_ROLES } from "@/shared/constants/role.constants";

export const RoleEnum = z.enum(ORGANIZATION_ROLES);
export const StatusEnum = z.enum(["AKTIF", "CUTI", "PENSIUN", "PINDAH", "NON_AKTIF"]);
export const JenisJabatanEnum = z.enum(["JPT", "ADMINISTRATOR", "PENGAWAS", "PELAKSANA", "FUNGSIONAL"]);

export const passwordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .regex(/[A-Z]/, "Password harus mengandung huruf besar")
  .regex(/[a-z]/, "Password harus mengandung huruf kecil")
  .regex(/[0-9]/, "Password harus mengandung angka")
  .regex(/[^A-Za-z0-9]/, "Password harus mengandung karakter spesial");

const emptyStringToUndefined = z.literal("").transform(() => undefined);

const refineBusinessLogic = <T extends z.ZodTypeAny>(schema: T) => {
  return schema
    .refine((data: any) => isValidJabatan(data.jenisJabatan, data.jabatan), {
      message: "Jabatan tidak sesuai dengan jenis jabatan",
      path: ["jabatan"],
    })
    .refine((data: any) => isValidGolongan(data.jenisJabatan, data.golongan), {
      message: "Golongan tidak sesuai dengan jenis jabatan",
      path: ["golongan"],
    });
};

const basePegawaiFields = z.object({
  nip: z.string().length(18, "NIP harus 18 digit").regex(/^\d+$/, "NIP hanya boleh berisi angka"),
  namaLengkap: z.string().min(1, "Nama lengkap wajib diisi").max(200, "Nama terlalu panjang"),
  jabatan: z.string().min(1, "Jabatan wajib diisi").max(200, "Jabatan terlalu panjang"),
  jenisJabatan: JenisJabatanEnum,
  golongan: z.string().min(1, "Golongan wajib diisi").max(20, "Golongan terlalu panjang"),
  status: StatusEnum,
  role: RoleEnum,
});

export const BackendBasePegawaiSchema = basePegawaiFields.extend({
  unitKerjaId: z.string().uuid("Invalid unit kerja ID"),
  atasanId: z.string().uuid("Invalid atasan ID").optional().nullable(),
  tanggalMasuk: z.coerce.date({ errorMap: () => ({ message: "Tanggal masuk tidak valid" }) }),
  nipBps: z.string().length(9, "NIP BPS harus 9 digit").regex(/^\d+$/, "NIP BPS hanya boleh berisi angka").optional(),
  nomorHp: z.string().min(10, "Nomor HP minimal 10 digit").max(15, "Nomor HP maksimal 15 digit").regex(/^[0-9+\-\s()]+$/, "Format nomor HP tidak valid").optional(),
  eselon: z.string().max(20, "Eselon terlalu panjang").optional(),
  foto: z.string().url("URL foto tidak valid").optional(),
});

export const CreatePegawaiSchema = refineBusinessLogic(
  BackendBasePegawaiSchema.extend({
    email: z.string().email("Format email tidak valid"),
    password: passwordSchema,
  })
);

export const UpdatePegawaiSchema = refineBusinessLogic(BackendBasePegawaiSchema);

export type CreatePegawaiInput = z.infer<typeof CreatePegawaiSchema>;
export type UpdatePegawaiInput = z.infer<typeof UpdatePegawaiSchema>;

export const PegawaiFormSchema = basePegawaiFields.extend({
  unitKerjaId: z.string().min(1, "Unit kerja wajib diisi"), 
  atasanId: z.string().optional().or(emptyStringToUndefined),
  tanggalMasuk: z.union([z.string().min(1, "Tanggal masuk wajib diisi"), z.date()]).transform((val) => new Date(val)),
  nipBps: z.string().length(9, "NIP BPS harus 9 digit").optional().or(emptyStringToUndefined),
  nomorHp: phoneSchema.optional().or(emptyStringToUndefined),
  eselon: z.string().max(20).optional().or(emptyStringToUndefined),
  foto: z.string().url("URL foto tidak valid").optional().or(emptyStringToUndefined),
});

export const pegawaiSchema = refineBusinessLogic(
  PegawaiFormSchema.extend({
    email: z.string().min(1, "Email wajib diisi").email("Format email tidak valid"),
    password: z.string().min(8, "Password minimal 8 karakter"),
  })
);

export const createPegawaiSchema = pegawaiSchema; 

/** Field lokal yang tetap boleh dikelola Kinara setelah profil bersumber dari Menara. */
export const menaraReadOnlyUpdatePegawaiSchema = z
  .object({
    role: RoleEnum.optional(),
    atasanId: z.string().uuid("Invalid atasan ID").nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Minimal satu field wajib diisi",
  });
export type MenaraReadOnlyUpdatePegawaiInput = z.infer<typeof menaraReadOnlyUpdatePegawaiSchema>;

export const updatePegawaiSchema = refineBusinessLogic(PegawaiFormSchema);

export type PegawaiFormValues = z.infer<typeof pegawaiSchema>;
export type PegawaiFormInput = z.input<typeof pegawaiSchema>;

export type UpdatePegawaiFormValues = z.infer<typeof updatePegawaiSchema>;
export type UpdatePegawaiFormInput = z.input<typeof updatePegawaiSchema>;

export const PegawaiIdSchema = z.object({
  id: z.string().uuid("Invalid Pegawai ID"),
});

const optionalSearchSchema = z.preprocess(
  (value) => (typeof value === "string" ? value.trim() || undefined : value),
  z.string().max(100, "Search is too long").optional(),
);

export const pegawaiFilterSchema = z.object({
  unitKerjaId: z.string().uuid().optional(),
  status: StatusEnum.optional(),
  jenisJabatan: JenisJabatanEnum.optional(),
  search: optionalSearchSchema,
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const resetPasswordSchema = z.object({
  newPassword: passwordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const ToggleActiveSchema = z.object({
  isActive: z.boolean(),
});
export type ToggleActiveInput = z.infer<typeof ToggleActiveSchema>;
