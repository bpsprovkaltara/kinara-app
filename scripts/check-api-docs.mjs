#!/usr/bin/env node
/**
 * Guard drift docs/api.md vs route tree.
 *
 * Walk seluruh route.ts di bawah src/app/api/v1 → set "METHOD /path", parse heading
 * "### METHOD /path" di docs/api.md → bandingkan dua arah. Exit 1 bila ada
 * selisih; exit 0 cetak OK. Mode --list mencetak inventaris endpoint.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = join(ROOT, 'src/app/api/v1');
const DOC = join(ROOT, 'docs/api.md');

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (e === 'route.ts') out.push(p);
  }
  return out;
}

function routeSet() {
  const set = new Set();
  for (const f of walk(BASE).sort()) {
    const src = readFileSync(f, 'utf8');
    const rel = relative(BASE, f).replace(/\/route\.ts$/, '');
    const path = '/api/v1/' + rel.replace(/\[([^\]]+)\]/g, ':$1');
    for (const m of src.matchAll(/export\s+async\s+function\s+(GET|POST|PATCH|PUT|DELETE)/g)) {
      set.add(`${m[1]} ${path}`);
    }
  }
  return set;
}

function docSet() {
  const src = readFileSync(DOC, 'utf8');
  const set = new Set();
  for (const m of src.matchAll(/^### (GET|POST|PATCH|PUT|DELETE) (\/\S+)/gm)) {
    set.add(`${m[1]} ${m[2]}`);
  }
  return set;
}

const routes = routeSet();

if (process.argv.includes('--list')) {
  for (const k of [...routes].sort()) console.log(k);
  process.exit(0);
}

const docs = docSet();
const missing = [...routes].filter((k) => !docs.has(k));
const phantom = [...docs].filter((k) => !routes.has(k));

if (missing.length || phantom.length) {
  if (missing.length) {
    console.error('Endpoint di route tree tanpa seksi di docs/api.md:');
    for (const k of missing.sort()) console.error(`  - ${k}`);
  }
  if (phantom.length) {
    console.error('Seksi di docs/api.md tanpa route nyata:');
    for (const k of phantom.sort()) console.error(`  - ${k}`);
  }
  process.exit(1);
}

console.log(`OK — ${routes.size} endpoint terdokumentasi penuh (dua arah).`);
