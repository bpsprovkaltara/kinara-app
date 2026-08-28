/**
 * Modul: SSRF guard untuk URL user-supplied
 * Tanggung jawab: Validasi hostname target fetch sisi server. Dipakai rute
 *   yang melakukan fetch ke URL dari user (mis. link preview) agar tidak bisa
 *   dipakai men-probe jaringan internal.
 *
 * Kebijakan fail-closed:
 *   - IP literal (v4/v6, publik sekalipun) ditolak — allowlist per-IP bukan
 *     scope link preview, jadi keputusan biner lebih aman.
 *   - Hostname yang tidak bisa di-resolve ditolak eksplisit.
 *   - Salah satu alamat hasil resolve masuk rentang privat → ditolak.
 *
 * Catatan hardening lanjutan (DITUNDA): pin IP hasil resolusi ke koneksi
 * (anti DNS-rebinding penuh) via undici.Agent custom — lihat maintenance notes
 * plan 004.
 */

import dns from 'node:dns/promises';
import net from 'node:net';
import { AuthorizationError } from '@/core/errors/domain-error';

const BLOCKED_MESSAGE = 'Akses ke alamat jaringan internal tidak diizinkan';

/**
 * Memeriksa apakah alamat IP masuk rentang privat/loopback/link-local.
 * Mendukung IPv4 dan IPv6 (termasuk v6 dengan IPv4 tertanam).
 */
export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || // 0.0.0.0/8 — "this host"
      a === 10 || // 10.0.0.0/8 — RFC1918
      a === 127 || // 127.0.0.0/8 — loopback
      (a === 100 && b >= 64 && b <= 127) || // 100.64.0.0/10 — CGNAT
      (a === 169 && b === 254) || // 169.254.0.0/16 — link-local
      (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12 — RFC1918
      (a === 192 && b === 168) // 192.168.0.0/16 — RFC1918
    );
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1') return true; // loopback IPv6
    // IPv6 dengan IPv4 tertanam (mis. ::ffff:10.0.0.1) — evaluasi bagian v4-nya
    if (lower.includes('.')) {
      const v4 = lower.slice(lower.lastIndexOf(':') + 1);
      if (net.isIPv4(v4)) return isPrivateIp(v4);
    }
    // Baca hextet pertama sebagai angka; bentuk tak terparse (mis. "::")
    // dianggap privat — fail-closed.
    const first = parseInt(lower, 16);
    if (Number.isNaN(first)) return true;
    return (
      (first & 0xfe00) === 0xfc00 || // fc00::/7 — unique local
      (first & 0xffc0) === 0xfe80 // fe80::/10 — link-local
    );
  }
  return false;
}

/**
 * Validasi bahwa hostname URL hanya me-resolve ke alamat publik.
 *
 * Melempar AuthorizationError bila: hostname adalah IP literal (v4/v6 apa pun
 * — fail-closed, karena keputusan allowlist per-IP bukan scope link preview),
 * tidak bisa di-resolve, atau salah satu alamat private/loopback/link-local.
 * Dipanggil ulang untuk SETIAP hop redirect di rute pemanggil.
 */
export async function assertPublicHostname(hostname: string): Promise<void> {
  // URL.hostname untuk IPv6 memakai bracket — buang sebelum cek literal,
  // net.isIP tidak menerima bracket.
  const host = hostname.replace(/^\[/, '').replace(/\]$/, '');

  if (net.isIP(host) !== 0) {
    throw new AuthorizationError(BLOCKED_MESSAGE);
  }

  // lookup (bukan resolve) — mengembalikan error untuk hostname invalid dan
  // meng-cover seluruh keluarga alamat dalam satu panggilan { all: true }.
  let addresses: { address: string; family: number }[];
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    // NXDOMAIN dsb. — fail-closed, tidak lagi "biarkan fetch gagal alami"
    throw new AuthorizationError(BLOCKED_MESSAGE);
  }

  if (addresses.length === 0) {
    throw new AuthorizationError(BLOCKED_MESSAGE);
  }

  for (const { address } of addresses) {
    if (isPrivateIp(address)) {
      throw new AuthorizationError(BLOCKED_MESSAGE);
    }
  }
}
