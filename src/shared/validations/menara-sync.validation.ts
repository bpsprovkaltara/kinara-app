/**
 * Modul: kontrak input HTTP sinkronisasi Menara.
 * Body dibuat strict agar field profil atau secret tidak ikut diteruskan tanpa sengaja.
 */
import { z } from 'zod';

export const menaraSyncRequestSchema = z.union([
  z.object({ mode: z.literal('incremental') }).strict(),
  z.object({ mode: z.literal('snapshot'), dryRun: z.literal(true) }).strict(),
  z.object({ mode: z.literal('snapshot'), confirm: z.literal(true) }).strict(),
]);

/** Snapshot terjadwal menyelesaikan konflik yang penyebabnya diperbaiki di Kinara; event lamanya tidak dikirim ulang. */
export const menaraCronModeSchema = z.enum(['incremental', 'snapshot']);

export const menaraUnitMappingsSchema = z.object({
  mappings: z.array(z.object({
    menaraUnitKerjaId: z.string().trim().min(1).max(200),
    unitKerjaId: z.string().uuid(),
  }).strict()).min(1).max(500),
}).strict().superRefine(({ mappings }, context) => {
  const sourceIds = new Set(mappings.map((item) => item.menaraUnitKerjaId));
  const targetIds = new Set(mappings.map((item) => item.unitKerjaId));
  if (sourceIds.size !== mappings.length || targetIds.size !== mappings.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['mappings'], message: 'Source dan target mapping harus unik' });
  }
});
