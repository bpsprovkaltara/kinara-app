/**
 * Modul: Validasi: kotak-masuk.validation.ts
 * Tanggung jawab: Schema Zod input API Kotak Masuk (koneksi IMAP, daftar, dan surel).
 */

import { z } from 'zod';

export const ConnectKotakMasukSchema = z.object({
  username: z.string().trim().toLowerCase().email('Alamat surel tidak valid').max(320),
  password: z.string().min(1, 'Kata sandi wajib diisi').max(256),
});

const booleanFlag = z
  .enum(['1', '0', 'true', 'false'])
  .optional()
  .transform((value) => value === '1' || value === 'true');

export const KotakMasukListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  unread: booleanFlag,
  // Kata kunci dikirim ke SEARCH IMAP (perihal atau pengirim); ImapFlow yang mengutip.
  q: z.string().trim().max(100).optional().transform((value) => value || undefined),
});

/** UID IMAP: bilangan bulat positif 32 bit. */
export const KotakMasukUidSchema = z.coerce.number().int().min(1).max(4_294_967_295);

export const KotakMasukAttachmentIndexSchema = z.coerce.number().int().min(0).max(999);

export type ConnectKotakMasukInput = z.infer<typeof ConnectKotakMasukSchema>;
export type KotakMasukListQuery = z.infer<typeof KotakMasukListQuerySchema>;
