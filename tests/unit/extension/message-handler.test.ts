import { describe, expect, it, mock } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_ALLOWED_KINARA_ORIGINS,
  KIPAPP_BRIDGE_PROTOCOL_VERSION,
  KIPAPP_EXTENSION_VERSION,
} from '@/shared/kipapp-bridge/protocol';
import type { KipappAdapter } from '../../../extension/src/kipapp-adapter';
import { createExtensionMessageHandler } from '../../../extension/src/message-handler';

describe('extension background message handler', () => {
  it('FETCH_OWN_SKP: memvalidasi tahun lalu meneruskan hanya tahun ke adapter', async () => {
    const fetchOwnSkp = mock(async ({ tahun }: { tahun: number }) => ({ ok: true as const, data: { tahun, skp: [] } }));
    const handle = createExtensionMessageHandler({
      version: KIPAPP_EXTENSION_VERSION,
      protocolVersion: KIPAPP_BRIDGE_PROTOCOL_VERSION,
      capabilities: ['PING', 'FETCH_OWN_SKP'],
      allowedOrigins: DEFAULT_ALLOWED_KINARA_ORIGINS,
      kipappAdapter: { fetchOwnSkp } as unknown as KipappAdapter,
    });
    const sender = { origin: 'https://kinara.bps.go.id' };

    for (const payload of [undefined, null, {}, { tahun: '2026' }, { tahun: 1999 }]) {
      expect(await handle({ type: 'FETCH_OWN_SKP', payload }, sender)).toMatchObject({ ok: false, error: { code: 'INVALID_REQUEST' } });
    }
    expect(fetchOwnSkp).not.toHaveBeenCalled();

    expect(await handle({ type: 'FETCH_OWN_SKP', payload: { tahun: 2026, pegawaiid: '999' } }, sender)).toEqual({
      ok: true,
      data: { tahun: 2026, skp: [] },
    });
    expect(fetchOwnSkp).toHaveBeenCalledWith({ tahun: 2026 });
  });

  const activeProfile = {
    kipappPegawaiId: '119403',
    nip: '197712082000121002',
    nipBps: '340016185',
    nama: 'Dr. Mustaqim',
    jabatan: 'Kepala BPS Provinsi',
    unitKerja: 'BPS Provinsi Kalimantan Utara',
  };

  const handler = createExtensionMessageHandler({
    version: KIPAPP_EXTENSION_VERSION,
    protocolVersion: KIPAPP_BRIDGE_PROTOCOL_VERSION,
    capabilities: ['PING', 'GET_ACTIVE_PROFILE', 'FETCH_IMPORT_SCOPE'],
    allowedOrigins: DEFAULT_ALLOWED_KINARA_ORIGINS,
    kipappAdapter: {
      getActiveProfile: async () => ({ ok: true, data: activeProfile }),
      fetchImportScope: async (params) => ({
        ok: true,
        data: {
          scope: params.scope,
          tahun: params.tahun,
          payload: [{ timkerjaid: params.timkerjaid ?? '61088' }],
          externalKey: `kipapp:${params.scope}:${params.tahun}`,
        },
      }),
    },
  });

  it('merespons PING dari origin Web Kinara yang diizinkan dengan versi, protokol, dan kapabilitas', async () => {
    const response = await handler(
      { type: 'PING' },
      { origin: 'https://kinara.bps.go.id' },
    );

    expect(response).toEqual({
      ok: true,
      data: {
        version: '0.3.0',
        protocolVersion: 2,
        capabilities: ['PING', 'GET_ACTIVE_PROFILE', 'FETCH_IMPORT_SCOPE'],
      },
    });
  });

  it('menerima origin dari sender.url ketika sender.origin tidak tersedia', async () => {
    const response = await handler(
      { type: 'PING' },
      { url: 'http://localhost:3000/integrasi/kipapp' },
    );

    expect(response.ok).toBe(true);
  });

  it('meneruskan GET_ACTIVE_PROFILE ke kipappAdapter untuk origin yang diizinkan', async () => {
    const response = await handler(
      { type: 'GET_ACTIVE_PROFILE' },
      { origin: 'https://kinara.bps.go.id' },
    );

    expect(response).toEqual({
      ok: true,
      data: activeProfile,
    });
  });

  it('meneruskan galat UNAUTHENTICATED_KIPAPP dari kipappAdapter pada GET_ACTIVE_PROFILE', async () => {
    const unauthHandler = createExtensionMessageHandler({
      version: KIPAPP_EXTENSION_VERSION,
      protocolVersion: KIPAPP_BRIDGE_PROTOCOL_VERSION,
      capabilities: ['PING', 'GET_ACTIVE_PROFILE'],
      allowedOrigins: DEFAULT_ALLOWED_KINARA_ORIGINS,
      kipappAdapter: {
        getActiveProfile: async () => ({
          ok: false,
          error: {
            code: 'UNAUTHENTICATED_KIPAPP',
            message: 'Sesi KIPAPP belum login.',
          },
        }),
        fetchImportScope: async () => ({
          ok: false,
          error: {
            code: 'UNAUTHENTICATED_KIPAPP',
            message: 'Sesi KIPAPP belum login.',
          },
        }),
      },
    });

    const response = await unauthHandler(
      { type: 'GET_ACTIVE_PROFILE' },
      { origin: 'http://localhost:3000' },
    );

    expect(response).toEqual({
      ok: false,
      error: {
        code: 'UNAUTHENTICATED_KIPAPP',
        message: 'Sesi KIPAPP belum login.',
      },
    });
  });

  it('menolak pesan dari origin di luar allowlist Web Kinara', async () => {
    const response = await handler(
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

  it('meneruskan FETCH_IMPORT_SCOPE ke kipappAdapter untuk origin yang diizinkan', async () => {
    const response = await handler(
      {
        type: 'FETCH_IMPORT_SCOPE',
        payload: { scope: 'tim_matriks', tahun: 2026, timkerjaid: '61270' },
      },
      { origin: 'https://kinara.bps.go.id' },
    );

    expect(response).toEqual({
      ok: true,
      data: {
        scope: 'tim_matriks',
        tahun: 2026,
        payload: [{ timkerjaid: '61270' }],
        externalKey: 'kipapp:tim_matriks:2026',
      },
    });
  });

  it('menolak FETCH_IMPORT_SCOPE dengan payload tidak valid sebagai INVALID_REQUEST', async () => {
    const response = await handler(
      { type: 'FETCH_IMPORT_SCOPE', payload: { scope: 'invalid', tahun: 'abc' } },
      { origin: 'http://localhost:3000' },
    );

    expect(response).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_REQUEST' }),
    });
  });

  it('mengembalikan UNSUPPORTED_COMMAND untuk perintah allowlist yang belum diaktifkan', async () => {
    const response = await handler(
      { type: 'SAVE_PELAKSANAAN' },
      { origin: 'http://localhost:3000' },
    );

    expect(response).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'UNSUPPORTED_COMMAND' }),
    });
  });

  it('menolak perintah tidak dikenal dengan UNKNOWN_COMMAND', async () => {
    const response = await handler(
      { type: 'FETCH_ARBITRARY_URL' },
      { origin: 'http://localhost:3000' },
    );

    expect(response).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'UNKNOWN_COMMAND' }),
    });
  });

  it('menolak payload pesan yang tidak valid dengan INVALID_REQUEST', async () => {
    const response = await handler(null, { origin: 'http://localhost:3000' });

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

  it('menggunakan Manifest V3 versi 0.3.0 tanpa popup', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.version).toBe('0.3.0');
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
    // `webRequest` membaca header X-Auth halaman KIPAPP; `storage` hanya untuk storage.session.
    expect(manifest.permissions).toEqual(['storage', 'webRequest']);
  });

  it('mengonfigurasi externally_connectable untuk origin Web Kinara', () => {
    const matches = manifest.externally_connectable?.matches ?? [];
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.some((m) => m.includes('kinara'))).toBe(true);
  });
});
