/**
 * Modul: API: /api/v1/bahan/fetch-metadata
 * Tanggung jawab: Fetch OpenGraph / judul / favicon dari URL yang diberikan.
 *
 * KEAMANAN (SSRF protection — wajib):
 *   - Hanya izinkan skema http/https, termasuk pada setiap target redirect.
 *   - Resolve DNS lalu blokir alamat non-publik (privat, loopback, link-local,
 *     CGNAT, multicast, reserved, IPv4-mapped). Host yang tidak bisa di-resolve
 *     tidak di-fetch (fail-closed): `fetch` memakai resolver OS yang membaca
 *     /etc/hosts, sedangkan pemeriksaan ini memakai DNS, jadi hasil kosong tidak
 *     boleh dianggap aman.
 *   - Redirect diikuti manual (maksimal 3) dan setiap hop diperiksa ulang;
 *     `redirect: 'follow'` akan melewati pemeriksaan alamat.
 *   - Batasi ukuran respons (1MB) dan timeout fetch (5 detik).
 *   - Endpoint memerlukan sesi autentikasi.
 *
 * Batasan tersisa: alamat diperiksa sebelum `fetch` me-resolve ulang host,
 * sehingga DNS rebinding (TTL sangat pendek) belum tertutup sepenuhnya.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import dns from 'dns/promises';
import { BlockList, isIP, isIPv4 } from 'net';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { AppError } from '@/application/errors/AppError';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

// Timeout fetch metadata URL (ms), mencakup seluruh rantai redirect
const FETCH_TIMEOUT_MS = 5_000;
// Batas ukuran respons yang akan dibaca (1MB)
const MAX_RESPONSE_BYTES = 1_024 * 1_024;
// Batas redirect yang diikuti
const MAX_REDIRECTS = 3;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * Rentang alamat yang tidak boleh dijangkau server. `BlockList` Node juga
 * mencocokkan bentuk IPv4-mapped (`::ffff:7f00:1`) terhadap subnet IPv4.
 */
const BLOCKED_ADDRESSES = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8],       // "this network" — 0.0.0.0 menjangkau localhost di Linux
  ['10.0.0.0', 8],      // privat
  ['100.64.0.0', 10],   // CGNAT
  ['127.0.0.0', 8],     // loopback
  ['169.254.0.0', 16],  // link-local, termasuk metadata cloud
  ['172.16.0.0', 12],   // privat
  ['192.0.0.0', 24],    // IETF protocol assignments
  ['192.168.0.0', 16],  // privat
  ['198.18.0.0', 15],   // benchmark
  ['224.0.0.0', 3],     // multicast + reserved + broadcast
] as const) BLOCKED_ADDRESSES.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [
  ['::', 128],          // unspecified
  ['::1', 128],         // loopback
  ['fc00::', 7],        // unique local
  ['fe80::', 10],       // link-local
  ['ff00::', 8],        // multicast
] as const) BLOCKED_ADDRESSES.addSubnet(net, prefix, 'ipv6');

function isBlockedAddress(ip: string): boolean {
  return BLOCKED_ADDRESSES.check(ip, isIPv4(ip) ? 'ipv4' : 'ipv6');
}

function assertHttpUrl(url: URL): void {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ValidationError('Hanya URL http/https yang diizinkan');
  }
}

/**
 * Melempar AuthorizationError bila host resolve ke alamat yang diblokir.
 * Mengembalikan `false` bila host tidak resolve ke alamat apa pun.
 */
async function isPublicResolvableHost(url: URL): Promise<boolean> {
  // URL.hostname untuk IPv6 berbentuk "[::1]"; tanpa membuang kurung, literal
  // ini gagal di-resolve dan lolos dari pemeriksaan.
  const host = url.hostname.replace(/^\[(.*)\]$/, '$1');
  const addresses = isIP(host)
    ? [host]
    : (await Promise.all([
        dns.resolve4(host).catch(() => [] as string[]),
        dns.resolve6(host).catch(() => [] as string[]),
      ])).flat();
  if (addresses.some(isBlockedAddress)) {
    throw new AuthorizationError('Akses ke alamat jaringan internal tidak diizinkan');
  }
  return addresses.length > 0;
}

/**
 * Fetch dengan redirect manual: setiap hop divalidasi skema dan alamatnya.
 * Mengembalikan `null` bila host tak ter-resolve atau redirect melebihi batas.
 */
async function fetchWithSafeRedirects(
  start: URL,
  signal: AbortSignal,
): Promise<{ response: Response; finalUrl: URL } | null> {
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!(await isPublicResolvableHost(current))) return null;
    const response = await fetch(current.toString(), {
      signal,
      headers: {
        'User-Agent': 'KinaraBot/1.0 (link-preview)',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'manual',
    });
    const location = response.headers.get('location');
    if (!REDIRECT_STATUSES.has(response.status) || !location) {
      return { response, finalUrl: current };
    }
    current = new URL(location, current);
    assertHttpUrl(current);
  }
  return null;
}

/**
 * Mengambil teks pertama dari tag HTML yang cocok dengan selector sederhana.
 * Hanya dipakai untuk parsing OG/title — tidak perlu HTML parser lengkap.
 */
function extractMeta(html: string, property: string): string | undefined {
  // Cari <meta property="og:..." content="..."> atau <meta name="..." content="...">
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
    'i',
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`,
    'i',
  );
  return re.exec(html)?.[1] ?? re2.exec(html)?.[1];
}

function extractTitle(html: string): string | undefined {
  return /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1]?.trim();
}

/** POST — Ambil metadata (judul, deskripsi, favicon) dari URL yang diberikan. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const rawUrl: unknown = body?.url;

    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
      throw new ValidationError('URL wajib diisi');
    }

    // Validasi skema — hanya http/https yang diizinkan
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      throw new ValidationError('URL tidak valid');
    }

    assertHttpUrl(parsed);

    // Fetch konten halaman dengan timeout, redirect tervalidasi, dan cap ukuran
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    let html = '';
    let finalUrl = parsed;
    try {
      const result = await fetchWithSafeRedirects(parsed, controller.signal);
      if (!result) return ok({});
      finalUrl = result.finalUrl;

      // Baca maksimal MAX_RESPONSE_BYTES
      const reader = result.response.body?.getReader();
      if (reader) {
        const chunks: Uint8Array[] = [];
        let totalBytes = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          totalBytes += value.byteLength;
          chunks.push(value);
          if (totalBytes >= MAX_RESPONSE_BYTES) break;
        }
        html = new TextDecoder().decode(
          chunks.reduce((acc, c) => {
            const merged = new Uint8Array(acc.byteLength + c.byteLength);
            merged.set(acc);
            merged.set(c, acc.byteLength);
            return merged;
          }, new Uint8Array()),
        );
      }
    } catch (error) {
      // Penolakan SSRF/validasi diteruskan ke error mapping
      if (error instanceof AppError) throw error;
      // Fetch gagal (timeout/jaringan) — kembalikan hasil kosong agar UI tetap bisa menyimpan URL
      return ok({});
    } finally {
      clearTimeout(timer);
    }

    // Parsing metadata dari HTML
    const judul =
      extractMeta(html, 'og:title') ??
      extractMeta(html, 'twitter:title') ??
      extractTitle(html);

    const deskripsi =
      extractMeta(html, 'og:description') ??
      extractMeta(html, 'twitter:description') ??
      extractMeta(html, 'description');

    // Favicon: coba ambil dari /favicon.ico pada origin halaman akhir (setelah redirect)
    const faviconUrl = `${finalUrl.origin}/favicon.ico`;

    return ok({
      judul: judul ? judul.trim().slice(0, 500) : undefined,
      deskripsi: deskripsi ? deskripsi.trim().slice(0, 2000) : undefined,
      faviconUrl,
    });
  });
}
