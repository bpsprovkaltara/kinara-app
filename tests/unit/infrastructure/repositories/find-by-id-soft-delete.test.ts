/**
 * Kontrak soft-delete: findById pada repo inti harus memfilter deletedAt.
 * Inspeksi sumber (tanpa DB) agar regresi cepat terdeteksi.
 */
import { describe, expect, it } from 'bun:test';
import fs from 'fs';
import path from 'path';

const reposDir = path.resolve(
  __dirname,
  '../../../../src/infrastructure/database/repositories',
);

function findByIdBlock(source: string): string {
  const start = source.indexOf('async findById(id: string)');
  expect(start).toBeGreaterThanOrEqual(0);
  const next = source.indexOf('\n  async ', start + 10);
  return source.slice(start, next > 0 ? next : undefined);
}

describe('findById soft-delete contract', () => {
  for (const file of [
    'PrismaIKURepository.ts',
    'PrismaProyekRepository.ts',
    'PrismaAktivitasRepository.ts',
    'PrismaTimRepository.ts',
    'PrismaPegawaiRepository.ts',
  ]) {
    it(`${file} filters deletedAt in findById`, () => {
      const source = fs.readFileSync(path.join(reposDir, file), 'utf8');
      const block = findByIdBlock(source);
      expect(block).toMatch(/deletedAt:\s*null/);
      expect(block).toContain('findFirst');
    });
  }
});
