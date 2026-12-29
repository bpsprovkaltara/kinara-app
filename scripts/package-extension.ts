/**
 * Skrip: Pengemasan ekstensi Chromium MV3 Kinara KIPAPP Bridge.
 * Tanggung jawab: Membundel `extension/src/background.ts` menjadi `background.js`,
 * menyalin `extension/manifest.json`, dan menghasilkan berkas `.zip` siap unggah
 * ke Chrome Web Store (Unlisted) tanpa dependensi CLI eksternal.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { deflateRawSync } from 'node:zlib';

interface ZipEntryInput {
  name: string;
  content: Buffer;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Bangun arsip ZIP standar (DEFLATE) secara deterministik tanpa ketergantungan CLI `zip`. */
function createZipArchive(entries: ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = Buffer.from(entry.name, 'utf-8');
    const compressed = deflateRawSync(entry.content);
    const checksum = crc32(entry.content);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.content.length, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBytes, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(entry.content.length, 24);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBytes);
    offset += localHeader.length + nameBytes.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirectory.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirectory, eocd]);
}

export interface PackageExtensionOptions {
  rootDir?: string;
  outDir?: string;
}

export interface PackageExtensionResult {
  version: string;
  outDir: string;
  zipPath: string;
  entries: string[];
}

export async function packageExtension(
  options: PackageExtensionOptions = {},
): Promise<PackageExtensionResult> {
  const rootDir = resolve(options.rootDir ?? process.cwd());
  const extensionDir = join(rootDir, 'extension');
  const outDir = resolve(options.outDir ?? join(extensionDir, 'dist'));
  const unpackedDir = join(outDir, 'unpacked');

  mkdirSync(unpackedDir, { recursive: true });

  const manifestRaw = readFileSync(join(extensionDir, 'manifest.json'));
  const manifest = JSON.parse(manifestRaw.toString('utf-8')) as {
    version: string;
    icons: Record<string, string>;
  };

  const buildResult = await Bun.build({
    entrypoints: [join(extensionDir, 'src', 'background.ts')],
    outdir: unpackedDir,
    naming: 'background.js',
    target: 'browser',
    format: 'esm',
    minify: false,
  });

  if (!buildResult.success) {
    const details = buildResult.logs.map((log) => log.message).join('\n');
    throw new Error(`Gagal membundel background.ts ekstensi:\n${details}`);
  }

  writeFileSync(join(unpackedDir, 'manifest.json'), manifestRaw);
  const backgroundJs = readFileSync(join(unpackedDir, 'background.js'));

  const entries: ZipEntryInput[] = [
    { name: 'manifest.json', content: manifestRaw },
    { name: 'background.js', content: backgroundJs },
  ];
  for (const name of new Set(Object.values(manifest.icons))) {
    const content = readFileSync(join(extensionDir, name));
    writeFileSync(join(unpackedDir, name), content);
    entries.push({ name, content });
  }

  const zipPath = join(outDir, `kinara-kipapp-bridge-v${manifest.version}.zip`);
  writeFileSync(zipPath, createZipArchive(entries));

  return {
    version: manifest.version,
    outDir,
    zipPath,
    entries: entries.map((e) => e.name),
  };
}

if (import.meta.main) {
  const result = await packageExtension();
  console.log(`Ekstensi v${result.version} berhasil dikemas ke ${result.zipPath}`);
}
