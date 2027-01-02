import { expect, it } from 'bun:test';
import { UpdateBahanSchema } from '@/shared/validations/bahan.validation';

it('menerima penggantian berkas dari formulir bahan tanpa tautan atau deskripsi', () => {
  const body = { filePath: 'staged/p/a.pdf', url: null, deskripsi: null, faviconUrl: null };
  expect(UpdateBahanSchema.parse(body)).toEqual(body);
  expect(UpdateBahanSchema.safeParse({ ...body, url: 'bukan-url' }).success).toBe(false);
});
