/**
 * Unit tests: SSRF guard url-ssrf-guard
 * Fokus: tolak IP literal (v4/v6), hostname yang resolve ke alamat privat,
 * dan hostname yang tidak bisa di-resolve (fail-closed). dns.lookup di-mock.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('node:dns/promises', () => ({
  default: { lookup: vi.fn() },
}));

import dns from 'node:dns/promises';
import {
  assertPublicHostname,
  isPrivateIp,
} from '@/infrastructure/fetch/url-ssrf-guard';

const lookup = vi.mocked(dns.lookup);

function resolveTo(...addresses: string[]) {
  return lookup.mockResolvedValue(
    addresses.map((address, i) => ({ address, family: i === 1 ? 6 : 4 })),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('assertPublicHostname', () => {
  it.each([
    ['127.0.0.1', 'loopback v4'],
    ['10.0.0.5', 'RFC1918 10/8'],
    ['172.16.0.1', 'RFC1918 172.16/12'],
    ['192.168.1.1', 'RFC1918 192.168/16'],
    ['169.254.169.254', 'link-local metadata'],
    ['0.0.0.0', 'this-host'],
    ['100.64.0.1', 'CGNAT'],
    ['[::1]', 'loopback v6 ber-bracket'],
    ['::1', 'loopback v6'],
    ['fc00::1', 'ULA fc00::/7'],
    ['fd12::345', 'ULA fd00::/8'],
    ['fe80::1', 'link-local v6'],
    ['febf::1', 'batas atas fe80::/10'],
    ['::ffff:10.0.0.1', 'v4-mapped private'],
    ['8.8.8.8', 'IP literal publik — literal apa pun ditolak'],
    ['1.1.1.1', 'IP literal publik lain'],
  ])('melempar AuthorizationError untuk literal %s (%s)', async (host) => {
    await expect(assertPublicHostname(host)).rejects.toMatchObject({
      name: 'AuthorizationError',
      code: 'AUTHORIZATION_ERROR',
      message: 'Akses ke alamat jaringan internal tidak diizinkan',
    });
    expect(lookup).not.toHaveBeenCalled();
  });

  it('melempar bila salah satu alamat hasil resolve privat (DNS bisa multi-A)', async () => {
    resolveTo('8.8.8.8', '10.0.0.5');
    await expect(assertPublicHostname('example.test')).rejects.toMatchObject({
      code: 'AUTHORIZATION_ERROR',
    });
  });

  it('melempar bila hostname resolve ke private v6', async () => {
    resolveTo('fd12::6464:6572');
    await expect(assertPublicHostname('internal.test')).rejects.toMatchObject({
      code: 'AUTHORIZATION_ERROR',
    });
  });

  it('lolos bila semua alamat hasil resolve publik', async () => {
    resolveTo('93.184.216.34', '2606:2800:220:1:248:1893:25c8:1946');
    await expect(assertPublicHostname('example.test')).resolves.toBeUndefined();
    expect(lookup).toHaveBeenCalledWith('example.test', { all: true });
  });

  it('melempar bila lookup gagal / NXDOMAIN — fail-closed', async () => {
    lookup.mockRejectedValue(new Error('getaddrinfo ENOTFOUND'));
    await expect(assertPublicHostname('nxdomain.test')).rejects.toMatchObject({
      code: 'AUTHORIZATION_ERROR',
    });
  });

  it('melempar bila lookup mengembalikan daftar kosong — fail-closed', async () => {
    lookup.mockResolvedValue([]);
    await expect(assertPublicHostname('empty.test')).rejects.toMatchObject({
      code: 'AUTHORIZATION_ERROR',
    });
  });
});

describe('isPrivateIp', () => {
  it.each([
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.0.1',
    '127.8.8.8',
    '169.254.169.254',
    '0.0.0.0',
    '0.1.2.3',
    '100.64.0.1',
    '100.127.255.255',
    '::1',
    'fc00::1',
    'fdab::1234',
    'fe80::1',
    'febf::abcd',
    '::ffff:192.168.0.1',
    '::',
  ])('true untuk alamat privat %s', (ip) => {
    expect(isPrivateIp(ip)).toBe(true);
  });

  it.each([
    '8.8.8.8',
    '1.1.1.1',
    '172.32.0.1', // di luar 172.16/12
    '100.63.0.1', // di luar CGNAT
    '100.128.0.1', // di luar CGNAT
    '169.255.0.1', // di luar link-local 169.254/16
    '203.0.113.9',
    '2001:db8::1',
    '2606:4700::1111',
    'fec0::1', // site-local terdepresiasi — di luar daftar plan
    '::ffff:8.8.8.8',
    'bukan-ip',
  ])('false untuk alamat publik/non-IP %s', (ip) => {
    expect(isPrivateIp(ip)).toBe(false);
  });
});
