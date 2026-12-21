/**
 * Modul: Validasi: kipapp.validation.ts
 * Tanggung jawab: Schema Zod input API untuk kipapp (validasi).
 */

import { z } from 'zod';

export const KipappScopeEnum = z.enum(['tim_matriks', 'proyek', 'rk_proyek']);
export type KipappScope = z.infer<typeof KipappScopeEnum>;

/** Envelope impor: payload wajib array entri tidak kosong; isi entri divalidasi per entri oleh pipeline. */
export const kipappImportSchema = z.object({
  scope: KipappScopeEnum,
  source: z.string().min(1).default('manual'),
  payload: z.array(z.unknown()).min(1, 'Payload harus berupa array entri yang tidak kosong'),
  externalKey: z.string().optional(),
  timId: z.string().trim().min(1).optional(),
});

const rencanaKinerjaItemSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  rencanakinerja: z.string(),
  rkketuaid: z.union([z.string(), z.number()]).transform(String),
});

const timAnggotaSchema = z.object({
  pegawaiid: z.union([z.string(), z.number()]).transform(String),
  nipbaru: z.string().optional(),
  niplama: z.string().optional(),
  nama: z.string(),
  jabatanid: z.union([z.string(), z.number()]).optional().transform((v) => (v === undefined ? undefined : String(v))),
  jabatan: z.string().optional(),
  isketua: z.union([z.number(), z.boolean()]).optional(),
  rencanakinerja: z.array(rencanaKinerjaItemSchema).optional(),
});

export const timMatriksEntrySchema = z.object({
  timkerjaid: z.union([z.string(), z.number()]).transform(String),
  namatim: z.string(),
  leveltim: z.union([z.number(), z.string()]).optional(),
  pegawaiid: z.union([z.string(), z.number()]).optional().transform((v) => (v === undefined ? undefined : String(v))),
  periodeid: z.union([z.number(), z.string()]).optional(),
  tahun: z.union([z.number(), z.string()]).optional(),
  kodewilayah: z.string().optional(),
  unitkerjaid: z.union([z.string(), z.number()]).optional().transform((v) => (v === undefined ? undefined : String(v))),
  kodeunitkerja: z.string().optional(),
  namaunitkerja: z.string().optional(),
  anggota: z.array(timAnggotaSchema).default([]),
});

export const timMatriksPayloadSchema = z.array(timMatriksEntrySchema).min(1);

const proyekAnggotaSchema = z.object({
  anggotaid: z.union([z.string(), z.number()]).transform(String),
  pegawaiid: z.union([z.string(), z.number()]).transform(String),
  nipbaru: z.string().optional(),
  nama: z.string(),
  namajabatan: z.string().optional(),
  isadmin: z.union([z.number(), z.boolean()]).optional(),
});

export const proyekEntrySchema = z.object({
  proyekid: z.union([z.string(), z.number()]).transform(String),
  namaproyek: z.string(),
  rkketuaid: z.union([z.string(), z.number()]).transform(String),
  rencanakinerjaketua: z.string().optional(),
  namatim: z.string().optional(),
  timkerjaid: z.union([z.string(), z.number()]).optional().transform((v) => (v === undefined ? undefined : String(v))),
  periodeid: z.union([z.number(), z.string()]).optional(),
  tahun: z.union([z.number(), z.string()]).optional(),
  kodewilayah: z.string().optional(),
  unitkerjaid: z.union([z.string(), z.number()]).optional().transform((v) => (v === undefined ? undefined : String(v))),
  kodeunitkerja: z.string().optional(),
  namaunitkerja: z.string().optional(),
  anggota: z.array(proyekAnggotaSchema).default([]),
});

export const proyekPayloadSchema = z.array(proyekEntrySchema).min(1);

export type TimMatriksEntry = z.infer<typeof timMatriksEntrySchema>;
export type ProyekEntry = z.infer<typeof proyekEntrySchema>;

const requiredId = z.union([z.string(), z.number()]).transform(String).pipe(z.string().trim().min(1));
const nullableId = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((value) => (value === undefined || value === null ? null : String(value)));

/**
 * Satu baris response KIPAPP `/api/v1/rk/proyek` (spec M1 §4.2).
 * Identitas RK adalah `rkproyekid`; `rktimid` boleh null (tim level 2) dan bukan fallback identitas.
 */
export const rkProyekEntrySchema = z.object({
  rkproyekid: requiredId,
  rktimid: nullableId,
  anggotaid: requiredId,
  pegawaiid: requiredId,
  proyekid: requiredId,
  rkketuaid: requiredId,
  timkerjaid: requiredId,
  timkerjaidlevel2: nullableId,
  rencanakinerja: z.string().trim().min(1),
  nipbaru: z.string().optional(),
  periodeid: z.union([z.number(), z.string()]).optional(),
  tahun: z.union([z.number(), z.string()]).optional(),
});

export type RkProyekEntry = z.infer<typeof rkProyekEntrySchema>;
