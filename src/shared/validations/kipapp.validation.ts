/**
 * Modul: Validasi: kipapp.validation.ts
 * Tanggung jawab: Schema Zod input API untuk kipapp (validasi).
 */

import { z } from 'zod';

export const KipappScopeEnum = z.enum(['tim_matriks', 'proyek']);

export const kipappImportSchema = z.object({
  scope: KipappScopeEnum,
  source: z.string().min(1).default('manual'),
  payload: z.unknown(),
  externalKey: z.string().optional(),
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
