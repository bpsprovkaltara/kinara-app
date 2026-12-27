import { afterEach, describe, expect, it } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packageExtension } from '../../../scripts/package-extension';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('packageExtension', () => {
  it('membangun background.js dan menghasilkan berkas .zip siap unggah ke Chrome Web Store', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'kinara-ext-pkg-'));
    tempDirs.push(outDir);

    const result = await packageExtension({ outDir });

    expect(result.version).toBe('0.2.0');
    expect(existsSync(result.zipPath)).toBe(true);
    expect(result.entries).toEqual(['manifest.json', 'background.js']);

    // Verifikasi header lokal PK\x03\x04 dan daftar entri di arsip ZIP.
    const zipBuffer = readFileSync(result.zipPath);
    expect(zipBuffer.subarray(0, 4).toString('binary')).toBe('PK\x03\x04');
    expect(zipBuffer.includes(Buffer.from('manifest.json'))).toBe(true);
    expect(zipBuffer.includes(Buffer.from('background.js'))).toBe(true);
  });
});
