import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_ALLOWED_KINARA_ORIGINS,
  KIPAPP_BRIDGE_PROTOCOL_VERSION,
  KIPAPP_EXTENSION_VERSION,
} from '@/shared/kipapp-bridge/protocol';
import { createExtensionMessageHandler } from '../../../extension/src/message-handler';

describe('extension background message handler (v0.1.0)', () => {
  const handler = createExtensionMessageHandler({
    version: KIPAPP_EXTENSION_VERSION,
    protocolVersion: KIPAPP_BRIDGE_PROTOCOL_VERSION,
    capabilities: ['PING'],
    allowedOrigins: DEFAULT_ALLOWED_KINARA_ORIGINS,
  });

  it('merespons PING dari origin Web Kinara yang diizinkan dengan versi, protokol, dan kapabilitas', () => {
    const response = handler(
      { type: 'PING' },
      { origin: 'https://kinara.bps.go.id' },
    );

    expect(response).toEqual({
      ok: true,
      data: {
        version: '0.1.0',
        protocolVersion: 1,
        capabilities: ['PING'],
      },
    });
  });

  it('menerima origin dari sender.url ketika sender.origin tidak tersedia', () => {
    const response = handler(
      { type: 'PING' },
      { url: 'http://localhost:3000/integrasi/kipapp' },
    );

    expect(response.ok).toBe(true);
  });

  it('menolak pesan dari origin di luar allowlist Web Kinara', () => {
    const response = handler(
      { type: 'PING' },
      { origin: 'https://situs-lain.example.com' },
    );

    expect(response).toEqual({
      ok: false,
      error: {
        code: 'UNAUTHORIZED_ORIGIN',
        message: 'Origin pengirim tidak diizinkan mengakses jembatan KIPAPP.',
      },
    });
  });

  it('mengembalikan UNSUPPORTED_COMMAND untuk perintah allowlist yang belum diaktifkan di v0.1.0', () => {
    const response = handler(
      { type: 'GET_ACTIVE_PROFILE' },
      { origin: 'http://localhost:3000' },
    );

    expect(response).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'UNSUPPORTED_COMMAND' }),
    });
  });

  it('menolak perintah tidak dikenal dengan UNKNOWN_COMMAND', () => {
    const response = handler(
      { type: 'FETCH_ARBITRARY_URL' },
      { origin: 'http://localhost:3000' },
    );

    expect(response).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'UNKNOWN_COMMAND' }),
    });
  });

  it('menolak payload pesan yang tidak valid dengan INVALID_REQUEST', () => {
    const response = handler(null, { origin: 'http://localhost:3000' });

    expect(response).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_REQUEST' }),
    });
  });
});

describe('extension/manifest.json security & MV3 invariants', () => {
  const manifestPath = join(process.cwd(), 'extension', 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as {
    manifest_version: number;
    name: string;
    version: string;
    action?: { default_popup?: string };
    background?: { service_worker?: string };
    permissions?: string[];
    host_permissions?: string[];
    externally_connectable?: { matches?: string[] };
  };

  it('menggunakan Manifest V3 versi 0.1.0 tanpa popup', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.version).toBe('0.1.0');
    expect(manifest.background?.service_worker).toBe('background.js');
    expect(manifest.action?.default_popup).toBeUndefined();
  });

  it('membatasi host_permissions hanya ke domain KIPAPP dan tidak meminta izin luas', () => {
    expect(manifest.host_permissions).toBeDefined();
    expect(manifest.host_permissions?.length).toBeGreaterThan(0);
    for (const host of manifest.host_permissions ?? []) {
      expect(host).toContain('kipapp.bps.go.id');
      expect(host).not.toContain('<all_urls>');
      expect(host).not.toContain('*://*/*');
    }
    expect(manifest.permissions ?? []).not.toContain('cookies');
  });

  it('mengonfigurasi externally_connectable untuk origin Web Kinara', () => {
    const matches = manifest.externally_connectable?.matches ?? [];
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.some((m) => m.includes('kinara'))).toBe(true);
  });
});
