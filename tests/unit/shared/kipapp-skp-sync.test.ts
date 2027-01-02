import { describe, expect, it } from 'bun:test';
import { isKipappKirimEnabled, isSkpSyncEnabled } from '@/shared/config/kipapp-skp-sync';

const NIP = '199001012015011001';

describe('saklar Sinkron SKP', () => {
  it.each([undefined, '', 'off', 'true', ',', '199001012015011002'])('mati untuk nilai %p', (value) => {
    expect(isSkpSyncEnabled(NIP, { KIPAPP_SKP_SYNC: value })).toBe(false);
  });

  it('hidup untuk semua pegawai atau hanya NIP dalam daftar uji coba', () => {
    expect(isSkpSyncEnabled(NIP, { KIPAPP_SKP_SYNC: ' ALL ' })).toBe(true);
    expect(isSkpSyncEnabled(NIP, { KIPAPP_SKP_SYNC: `199001012015011002, ${NIP}` })).toBe(true);
    expect(isSkpSyncEnabled('19900101 201501 1 001', { KIPAPP_SKP_SYNC: NIP })).toBe(true);
  });

  it('tanpa NIP tidak pernah cocok dengan daftar', () => {
    for (const nip of [null, undefined, '', ' ']) expect(isSkpSyncEnabled(nip, { KIPAPP_SKP_SYNC: `${NIP},` })).toBe(false);
  });

  it('Kirim punya saklar sendiri dan tetap butuh Sinkron SKP', () => {
    expect(isKipappKirimEnabled(NIP, { KIPAPP_SKP_SYNC: 'all' })).toBe(false);
    expect(isKipappKirimEnabled(NIP, { KIPAPP_KIRIM: 'all' })).toBe(false);
    expect(isKipappKirimEnabled(NIP, { KIPAPP_SKP_SYNC: 'all', KIPAPP_KIRIM: NIP })).toBe(true);
    expect(isKipappKirimEnabled('199001012015011002', { KIPAPP_SKP_SYNC: 'all', KIPAPP_KIRIM: NIP })).toBe(false);
  });
});
