import { describe, expect, it } from 'bun:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { estimateSize, evaluateGroup, mergeCoverage, parseLcov, runGate, type Group } from '../../../scripts/coverage-gate';

/** Satu rekaman lcov: `hits` per baris berurutan dari baris 1, dan fungsi tercakup/total. */
function record(file: string, hits: number[], fn: { found: number; hit: number }): string {
  return [
    `SF:${file}`,
    `FNF:${fn.found}`,
    `FNH:${fn.hit}`,
    ...hits.map((count, i) => `DA:${i + 1},${count}`),
    `LF:${hits.length}`,
    `LH:${hits.filter((count) => count > 0).length}`,
    'end_of_record',
  ].join('\n');
}

const group = (threshold: { lines: number; functions: number }): Group => ({
  name: 'uji',
  include: ['src/a.ts', 'src/b.ts'],
  threshold,
});

describe('parseLcov', () => {
  it('membaca baris dan total fungsi per berkas', () => {
    const parsed = parseLcov(record('src/a.ts', [1, 0, 3], { found: 4, hit: 2 }));
    const file = parsed.get('src/a.ts');
    expect([...file!.lines]).toEqual([[1, 1], [2, 0], [3, 3]]);
    expect(file!.functionTotals).toEqual({ found: 4, hit: 2 });
  });
});

describe('mergeCoverage', () => {
  it('menganggap baris tercakup bila tercakup di salah satu run', () => {
    const unit = parseLcov(record('src/a.ts', [1, 0, 0], { found: 2, hit: 1 }));
    const integration = parseLcov(record('src/a.ts', [0, 2, 0], { found: 2, hit: 1 }));
    const merged = mergeCoverage([unit, integration]).get('src/a.ts')!;
    expect([...merged.lines.values()]).toEqual([1, 2, 0]);
  });
});

describe('estimateSize', () => {
  it('menghitung baris berisi kode dan fungsi, mengabaikan komentar dan penutup', () => {
    const source = ['/** blok', ' * komentar */', '// satu baris', 'export function f() {', '  return [1].map((x) => x);', '}', ''].join('\n');
    expect(estimateSize(source)).toEqual({ lines: 2, functions: 2 });
  });
});

describe('evaluateGroup', () => {
  const coverage = (a: number[], b: number[]) =>
    parseLcov([record('src/a.ts', a, { found: 2, hit: 2 }), record('src/b.ts', b, { found: 2, hit: 1 })].join('\n'));

  it('lulus bila lines dan functions memenuhi ambang', () => {
    const result = evaluateGroup(group({ lines: 80, functions: 50 }), coverage([1, 1, 1, 1], [1, 1, 1, 0]), ['src/a.ts', 'src/b.ts']);
    expect(result.failures).toEqual([]);
    expect(result.lines.pct).toBeCloseTo(87.5);
    expect(result.functions.pct).toBeCloseTo(75);
  });

  it('gagal dan menyebut grup bila lines turun di bawah ambang', () => {
    const result = evaluateGroup(group({ lines: 80, functions: 50 }), coverage([1, 0, 0, 0], [1, 1, 0, 0]), ['src/a.ts', 'src/b.ts']);
    expect(result.failures).toEqual(['uji: lines 37.50% < 80%']);
  });

  it('gagal dan menyebut grup bila functions turun di bawah ambang', () => {
    const result = evaluateGroup(group({ lines: 10, functions: 90 }), coverage([1, 1], [1, 1]), ['src/a.ts', 'src/b.ts']);
    expect(result.failures).toEqual(['uji: functions 75.00% < 90%']);
  });

  it('menghitung berkas yang tak pernah dimuat tes sebagai 0% dengan ukuran perkiraan', () => {
    const sizeOf = () => ({ lines: 8, functions: 2 });
    const result = evaluateGroup(group({ lines: 80, functions: 50 }), coverage([1, 1], [1, 1]), ['src/a.ts', 'src/b.ts', 'src/c.ts'], sizeOf);
    expect(result.missing).toBe(1);
    expect(result.failures).toEqual(['uji: lines 33.33% < 80%']);
    expect(result.functions.pct).toBeCloseTo(50);
  });

  it('tidak menggagalkan floor global karena berkas yang belum dimuat', () => {
    const result = evaluateGroup(group({ lines: 10, functions: 10 }), coverage([1], [1]), ['src/a.ts', 'src/c.ts']);
    expect(result.failures).toEqual([]);
  });
});

describe('runGate', () => {
  it('menggabungkan lcov, memetakan path mutlak ke relatif, dan menilai tiap grup', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'coverage-gate-'));
    mkdirSync(path.join(root, 'src'));
    for (const name of ['a.ts', 'b.ts']) writeFileSync(path.join(root, 'src', name), '');
    const unit = record(`${root}/src/a.ts`, [1, 1], { found: 1, hit: 1 });
    const integration = record('src/b.ts', [1, 0], { found: 1, hit: 0 });

    const ok = runGate([unit, integration], root, [{ name: 'src', include: ['src/*.ts'], threshold: { lines: 70, functions: 0 } }]);
    expect(ok.failures).toEqual([]);

    const strict = runGate([unit, integration], root, [{ name: 'src', include: ['src/*.ts'], threshold: { lines: 90, functions: 0 } }]);
    expect(strict.failures).toEqual(['src: lines 75.00% < 90%']);
  });
});
