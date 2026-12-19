/**
 * Kontrak `scripts/browser-slot.sh`: passthrough di CI, pakai `with-browser-slot` bila ada,
 * menolak checkout terkelola tanpa slot, dan fallback satu worker untuk clone mandiri.
 * Skrip disalin ke direktori sementara supaya hasil tidak bergantung lokasi checkout ini.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';

const source = path.resolve(__dirname, '../../../scripts/browser-slot.sh');
const tmpRoots: string[] = [];

afterAll(() => {
  for (const dir of tmpRoots) fs.rmSync(dir, { recursive: true, force: true });
});

/** Membuat `<root>/<rel>/scripts/browser-slot.sh`, mengembalikan root repo tiruan. */
function fakeRepo(root: string, rel: string): string {
  const repo = path.join(root, rel);
  fs.mkdirSync(path.join(repo, 'scripts'), { recursive: true });
  fs.copyFileSync(source, path.join(repo, 'scripts/browser-slot.sh'));
  return repo;
}

function run(repo: string, env: Record<string, string>) {
  const result = spawnSync('sh', [path.join(repo, 'scripts/browser-slot.sh'), 'sh', '-c', 'echo PW=${PW_WORKERS:-unset}'], {
    env: { PATH: '/usr/bin:/bin', HOME: repo, ...env },
    encoding: 'utf8',
  });
  return { code: result.status, out: result.stdout.trim(), err: result.stderr };
}

function tmp(): string {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'browser-slot-')));
  tmpRoots.push(dir);
  return dir;
}

describe('scripts/browser-slot.sh', () => {
  it('meneruskan perintah apa adanya saat CI', () => {
    const repo = fakeRepo(tmp(), 'app');
    expect(run(repo, { CI: 'true' })).toMatchObject({ code: 0, out: 'PW=unset' });
  });

  it('memakai with-browser-slot dari PATH bila tersedia', () => {
    const root = tmp();
    const repo = fakeRepo(root, 'app');
    const bin = path.join(root, 'bin');
    fs.mkdirSync(bin);
    fs.writeFileSync(path.join(bin, 'with-browser-slot'), '#!/bin/sh\necho SLOT "$@"\n', { mode: 0o755 });
    const res = run(repo, { PATH: `${bin}:/usr/bin:/bin` });
    expect(res.out.startsWith('SLOT sh -c')).toBe(true);
  });

  it('clone mandiri tanpa slot berjalan dengan satu worker', () => {
    const repo = fakeRepo(tmp(), 'app');
    const res = run(repo, {});
    expect(res).toMatchObject({ code: 0, out: 'PW=1' });
    expect(res.err).toContain('Standalone checkout');
  });

  it('menolak checkout terkelola workspace tanpa with-browser-slot', () => {
    const root = tmp();
    fs.writeFileSync(path.join(root, 'WORKFLOW.md'), '');
    fs.mkdirSync(path.join(root, 'setup'));
    fs.writeFileSync(path.join(root, 'setup/repos.toml'), '');
    const repo = fakeRepo(root, '01-active/app');
    const res = run(repo, {});
    expect(res.code).toBe(127);
    expect(res.err).toContain('with-browser-slot');
  });
});
