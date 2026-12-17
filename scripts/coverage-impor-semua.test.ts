/**
 * Hanya dijalankan oleh scripts/coverage-gate.ts. `bun test --coverage` tidak
 * melaporkan berkas yang tidak pernah di-import, sehingga penyebut menyusut;
 * run ini memuat semua berkas dalam cakupan supaya daftar barisnya tercatat.
 * Hit dari run ini TIDAK dipakai (import saja menjalankan baris top-level).
 */
import { it, mock } from 'bun:test';
import { Glob } from 'bun';
import { dalamCakupan } from './coverage-scope';

// Font Next.js biasanya diubah oleh compiler Next.js sebelum layout dimuat.
const font = () => ({ className: '', variable: '' });
mock.module('next/font/local', () => ({ default: font }));
mock.module('next/font/google', () => ({ Fraunces: font }));

const berkas = [...new Glob('src/**/*').scanSync('.'), 'proxy.ts'].filter(dalamCakupan).sort();

it('memuat semua berkas dalam cakupan', async () => {
  const gagal: string[] = [];
  for (const f of berkas) {
    try {
      await import(`${process.cwd()}/${f}`);
    } catch (e) {
      gagal.push(`${f} :: ${(e as Error).message.slice(0, 100)}`);
    }
  }
  if (gagal.length) {
    throw new Error(`Berkas coverage gagal dimuat:\n${gagal.join('\n')}`);
  }
}, 300_000);
