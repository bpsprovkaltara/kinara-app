import { afterEach, describe, expect, it } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packageExtension } from '../../../scripts/package-extension';
import { DEFAULT_ALLOWED_KINARA_ORIGINS, isAllowedOrigin } from '@/shared/kipapp-bridge/protocol';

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

    expect(result.version).toBe('0.3.0');
    expect(existsSync(result.zipPath)).toBe(true);
    expect(result.entries).toEqual(['manifest.json', 'background.js', 'icon-128.png']);
    // Load unpacked memakai folder ini, jadi ikonnya harus ikut.
    expect(existsSync(join(outDir, 'unpacked', 'icon-128.png'))).toBe(true);

    // Verifikasi header lokal PK\x03\x04 dan daftar entri di arsip ZIP.
    const zipBuffer = readFileSync(result.zipPath);
    expect(zipBuffer.subarray(0, 4).toString('binary')).toBe('PK\x03\x04');
    expect(zipBuffer.includes(Buffer.from('manifest.json'))).toBe(true);
    expect(zipBuffer.includes(Buffer.from('background.js'))).toBe(true);
  });

  it('manifest memenuhi syarat toko dan sama dengan allowlist origin, termasuk Kinara produksi', () => {
    const manifest = JSON.parse(readFileSync('extension/manifest.json', 'utf-8')) as {
      description: string;
      icons: Record<string, string>;
      externally_connectable: { matches: string[] };
    };
    expect(manifest.description.length).toBeLessThanOrEqual(132);
    const png = readFileSync(join('extension', manifest.icons['128']));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([128, 128]);

    expect(manifest.externally_connectable.matches).toEqual(DEFAULT_ALLOWED_KINARA_ORIGINS.map((origin) => `${origin}/*`));
    expect(isAllowedOrigin('https://kinara.kaltarastats.id', DEFAULT_ALLOWED_KINARA_ORIGINS)).toBe(true);
    // Aplikasi lain di domain yang sama tidak boleh memakai jembatan ini.
    expect(isAllowedOrigin('https://menara.kaltarastats.id', DEFAULT_ALLOWED_KINARA_ORIGINS)).toBe(false);
    expect(isAllowedOrigin('http://kinara.kaltarastats.id', DEFAULT_ALLOWED_KINARA_ORIGINS)).toBe(false);
  });
});
