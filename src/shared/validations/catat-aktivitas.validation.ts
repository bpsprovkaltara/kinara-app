/**
 * Modul: Validasi: catat-aktivitas.validation.ts
 * Tanggung jawab: Schema Zod form "Catat aktivitas" di aplikasi mobile `/m`.
 * Form ini selalu membuat aktivitas belum tertaut (kode CTT-XXXX); penautan ke
 * RK Anggota dilakukan kemudian di versi web.
 */

import { z } from "zod";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const catatAktivitasSchema = z.object({
  name: z.string().trim().min(1, "Nama aktivitas wajib diisi").max(500),
  description: z.string().trim().max(2000).optional(),
  tanggal: z.string().regex(ISO_DATE, "Tanggal tidak valid"),
});

export type CatatAktivitasInput = z.infer<typeof catatAktivitasSchema>;

/**
 * Payload POST /api/v1/aktivitas untuk aktivitas belum tertaut satu hari.
 * Tanpa rkAnggotaId, kegiatanId, siklusId, dan kode: server membuat kode CTT berikutnya.
 */
export function toCreateCatatanPayload(input: CatatAktivitasInput) {
  const description = input.description?.trim();
  return {
    name: input.name.trim(),
    ...(description ? { description } : {}),
    startDate: input.tanggal,
    dueDate: input.tanggal,
  };
}
