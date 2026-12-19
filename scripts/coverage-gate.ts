/**
 * Gate coverage per jalur dari lcov `bun test --coverage` (issue #126).
 *
 * Bun hanya menulis baris (`DA`/`LF`/`LH`) dan fungsi (`FNF`/`FNH`) ke lcov: tanpa cabang
 * dan statement, jadi gate ini mengukur lines dan functions saja. Beberapa lcov (unit +
 * integrasi) digabung: baris/fungsi dianggap tercakup bila tercakup di salah satu berkas.
 * Grup dan ambangnya meniru ambang coverage lama (istanbul) yang diukur ulang untuk Bun.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

export interface FileCoverage {
  /** nomor baris -> jumlah eksekusi */
  lines: Map<number, number>;
  /** nama fungsi -> jumlah eksekusi (hanya bila lcov memuat `FNDA`) */
  functions: Map<string, number>;
  /** Total fungsi menurut `FNF`/`FNH` bila lcov tak memuat `FNDA` per fungsi. */
  functionTotals?: { found: number; hit: number };
}

export interface Threshold {
  lines: number;
  functions: number;
}

export interface Group {
  name: string;
  /** Pola glob (relatif ke root repo) yang termasuk grup ini. */
  include: string[];
  exclude?: string[];
  threshold: Threshold;
}

export interface GroupResult {
  group: Group;
  files: number;
  /** Berkas sumber yang tak pernah dimuat tes (dihitung 0% dengan ukuran perkiraan). */
  missing: number;
  lines: { found: number; hit: number; pct: number };
  functions: { found: number; hit: number; pct: number };
  failures: string[];
}

const SOURCE = ['src/**/*.{ts,tsx}', 'proxy.ts'];
const NOT_SOURCE = ['src/infrastructure/database/prisma/generated-client/**', 'src/**/*.d.ts'];
const SERVER_CODE = [
  'src/{core,application,infrastructure,interface-adapters,shared,shared-kernel}/**/*.{ts,tsx}',
  'src/app/api/**/*.{ts,tsx}',
];

/**
 * Floor global = baseline terukur lcov Bun 2026-12-19 (lines 39,40%, functions 43,61% lokal; margin untuk selisih CI, termasuk lane komponen);
 * hanya boleh naik, target 80 (docs/testing.md). Lebih rendah dari baseline istanbul
 * karena Bun tak melaporkan cabang/statement dan ukuran berkas tak termuat hanya perkiraan.
 */
export const GLOBAL_FLOOR: Threshold = { lines: 38, functions: 43 };

export const GROUPS: Group[] = [
  { name: 'global', include: SOURCE, exclude: NOT_SOURCE, threshold: GLOBAL_FLOOR },
  { name: 'server', include: SERVER_CODE, exclude: NOT_SOURCE, threshold: { lines: 80, functions: 80 } },
  {
    name: 'menara',
    include: [
      'src/application/services/menara-sync-service.ts',
      'src/infrastructure/menara/menara-client.ts',
      'src/shared/config/menara-feature.ts',
      'src/shared/validations/menara-sync.validation.ts',
    ],
    threshold: { lines: 80, functions: 80 },
  },
  {
    name: 'sync-tim',
    include: ['src/application/services/team-membership-writer.ts', 'src/application/services/sync-api/*.ts'],
    threshold: { lines: 80, functions: 80 },
  },
];

export function parseLcov(text: string): Map<string, FileCoverage> {
  const files = new Map<string, FileCoverage>();
  let current: FileCoverage | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('SF:')) {
      current = { lines: new Map(), functions: new Map() };
      files.set(line.slice(3), current);
    } else if (!current) {
      continue;
    } else if (line.startsWith('DA:')) {
      const [no, hits] = line.slice(3).split(',');
      current.lines.set(Number(no), Number(hits));
    } else if (line.startsWith('FNDA:')) {
      const [hits, ...name] = line.slice(5).split(',');
      current.functions.set(name.join(','), Number(hits));
    } else if (line.startsWith('FNF:')) {
      current.functionTotals = { found: Number(line.slice(4)), hit: current.functionTotals?.hit ?? 0 };
    } else if (line.startsWith('FNH:')) {
      current.functionTotals = { found: current.functionTotals?.found ?? 0, hit: Number(line.slice(4)) };
    } else if (line === 'end_of_record') {
      current = null;
    }
  }
  return files;
}

/** Gabungkan hasil beberapa run: baris tercakup bila tercakup di salah satu run. */
export function mergeCoverage(parts: Map<string, FileCoverage>[]): Map<string, FileCoverage> {
  const merged = new Map<string, FileCoverage>();
  for (const part of parts) {
    for (const [file, cov] of part) {
      const into: FileCoverage = merged.get(file) ?? { lines: new Map(), functions: new Map() };
      for (const [no, hits] of cov.lines) into.lines.set(no, (into.lines.get(no) ?? 0) + hits);
      for (const [name, hits] of cov.functions) into.functions.set(name, (into.functions.get(name) ?? 0) + hits);
      if (cov.functionTotals) {
        // Tanpa FNDA per fungsi, jumlah fungsi terpakai tak bisa digabung tepat: ambil run terbaik.
        const best = into.functionTotals;
        if (!best || cov.functionTotals.hit > best.hit) into.functionTotals = { ...cov.functionTotals };
      }
      merged.set(file, into);
    }
  }
  return merged;
}

const pct = (hit: number, found: number) => (found === 0 ? 100 : (hit / found) * 100);

function functionCounts(cov: FileCoverage): { found: number; hit: number } {
  if (cov.functions.size > 0) {
    return { found: cov.functions.size, hit: [...cov.functions.values()].filter((hits) => hits > 0).length };
  }
  return cov.functionTotals ?? { found: 0, hit: 0 };
}

export interface Size {
  lines: number;
  functions: number;
}

/**
 * Perkiraan ukuran berkas yang tak pernah dimuat tes (Bun tak melaporkannya, istanbul
 * melaporkannya 0%): baris = baris berisi kode (bukan kosong/komentar/penutup), fungsi =
 * jumlah `function` dan `=>`. Hanya perkiraan; cukup agar berkas tak tersentuh menurunkan persentase.
 */
export function estimateSize(source: string): Size {
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('//') && !/^[)}\]{[(,;]+$/.test(line));
  return { lines: code.length, functions: (source.match(/\bfunction\b|=>/g) ?? []).length };
}

/**
 * `sources`: seluruh berkas sumber yang masuk grup. Berkas yang tak muncul di lcov (tak pernah
 * dimuat tes) dihitung 0% dengan ukuran dari `sizeOf` (bawaan: 0, tak memengaruhi persentase).
 */
export function evaluateGroup(
  group: Group,
  coverage: Map<string, FileCoverage>,
  sources: string[],
  sizeOf: (file: string) => Size = () => ({ lines: 0, functions: 0 }),
): GroupResult {
  const failures: string[] = [];
  let lineFound = 0;
  let lineHit = 0;
  let fnFound = 0;
  let fnHit = 0;
  let files = 0;
  const missing: string[] = [];
  for (const source of sources) {
    const cov = coverage.get(source);
    if (!cov) {
      missing.push(source);
      const size = sizeOf(source);
      lineFound += size.lines;
      fnFound += size.functions;
      continue;
    }
    files += 1;
    lineFound += cov.lines.size;
    lineHit += [...cov.lines.values()].filter((hits) => hits > 0).length;
    const fn = functionCounts(cov);
    fnFound += fn.found;
    fnHit += fn.hit;
  }
  const lines = { found: lineFound, hit: lineHit, pct: pct(lineHit, lineFound) };
  const functions = { found: fnFound, hit: fnHit, pct: pct(fnHit, fnFound) };
  if (lines.pct < group.threshold.lines) {
    failures.push(`${group.name}: lines ${lines.pct.toFixed(2)}% < ${group.threshold.lines}%`);
  }
  if (functions.pct < group.threshold.functions) {
    failures.push(`${group.name}: functions ${functions.pct.toFixed(2)}% < ${group.threshold.functions}%`);
  }
  return { group, files, missing: missing.length, lines, functions, failures };
}

/** Berkas sumber di disk yang cocok dengan grup (include dikurangi exclude). */
export function listGroupSources(group: Group, root: string): string[] {
  const excluded = (group.exclude ?? []).map((pattern) => new Bun.Glob(pattern));
  const found = new Set<string>();
  for (const pattern of group.include) {
    for (const file of new Bun.Glob(pattern).scanSync({ cwd: root })) {
      if (!excluded.some((glob) => glob.match(file))) found.add(file);
    }
  }
  return [...found].sort();
}

/** Ubah `SF:` (mutlak atau relatif) menjadi path relatif ke root repo. */
export function normalizePaths(
  coverage: Map<string, FileCoverage>,
  root: string,
): Map<string, FileCoverage> {
  const prefix = root.endsWith('/') ? root : `${root}/`;
  return new Map([...coverage].map(([file, cov]) => [file.startsWith(prefix) ? file.slice(prefix.length) : file, cov]));
}

export function runGate(lcovTexts: string[], root: string, groups: Group[] = GROUPS) {
  const coverage = normalizePaths(mergeCoverage(lcovTexts.map(parseLcov)), root);
  const sizeOf = (file: string) => estimateSize(readFileSync(path.join(root, file), 'utf8'));
  const results = groups.map((group) => evaluateGroup(group, coverage, listGroupSources(group, root), sizeOf));
  return { results, failures: results.flatMap((result) => result.failures) };
}

if (import.meta.main) {
  const paths = process.argv.slice(2);
  if (paths.length === 0) {
    console.error('Pemakaian: bun scripts/coverage-gate.ts <lcov.info> [<lcov.info> ...]');
    process.exit(2);
  }
  const { results, failures } = runGate(paths.map((path) => readFileSync(path, 'utf8')), process.cwd());
  for (const { group, files, missing, lines, functions } of results) {
    console.log(
      `${group.name.padEnd(9)} files ${String(files).padStart(4)} (+${missing} tak termuat)  lines ${lines.pct.toFixed(2)}% (>=${group.threshold.lines})  functions ${functions.pct.toFixed(2)}% (>=${group.threshold.functions})`,
    );
  }
  if (failures.length > 0) {
    console.error(`\nGate coverage GAGAL:\n${failures.map((failure) => `  - ${failure}`).join('\n')}`);
    process.exit(1);
  }
  console.log('\nGate coverage lulus.');
}
