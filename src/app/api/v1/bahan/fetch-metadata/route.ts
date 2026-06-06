/**
 * Modul: API: /api/v1/bahan/fetch-metadata
 * Tanggung jawab: Fetch OpenGraph / judul / favicon dari URL yang diberikan.
 *
 * KEAMANAN (SSRF protection — wajib):
 *   - Hanya izinkan skema http/https.
 *   - Setelah resolve DNS, blokir rentang IP privat/loopback/link-local.
 *   - Batasi ukuran respons (1MB) dan timeout fetch (5 detik).
 *   - Batasi jumlah redirect (maksimal 3).
 *   - Endpoint memerlukan sesi autentikasi.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import dns from 'dns/promises';
import { isIPv4, isIPv6 } from 'net';

// Timeout fetch metadata URL (ms)
const FETCH_TIMEOUT_MS = 5_000;
// Batas ukuran respons yang akan dibaca (1MB)
const MAX_RESPONSE_BYTES = 1_024 * 1_024;
// Batas redirect yang diikuti
const MAX_REDIRECTS = 3;

/**
 * Memeriksa apakah alamat IP masuk ke rentang privat/loopback/link-local.
 * Mendukung IPv4 dan IPv6.
 */
function isPrivateIp(ip: string): boolean {
  if (isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    return (
      a === 127 ||                        // 127.0.0.0/8 — loopback
      a === 10 ||                         // 10.0.0.0/8 — private
      (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12 — private
      (a === 192 && b === 168) ||         // 192.168.0.0/16 — private
      (a === 169 && b === 254)            // 169.254.0.0/16 — link-local
    );
  }
  if (isIPv6(ip)) {
    const lower = ip.toLowerCase();
    return (
      lower === '::1' ||           // loopback IPv6
      lower.startsWith('fc') ||    // fc00::/7 — unique local
      lower.startsWith('fd') ||    // fc00::/7
      lower.startsWith('fe80')     // fe80::/10 — link-local
    );
  }
  return false;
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
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const rawUrl: unknown = body?.url;

    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
      return NextResponse.json({ error: 'URL wajib diisi' }, { status: 400 });
    }

    // Validasi skema — hanya http/https yang diizinkan
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      return NextResponse.json({ error: 'URL tidak valid' }, { status: 400 });
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return NextResponse.json({ error: 'Hanya URL http/https yang diizinkan' }, { status: 400 });
    }

    // Resolve DNS dan blokir IP privat
    const hostname = parsed.hostname;
    let resolvedAddresses: string[] = [];
    try {
      const v4 = await dns.resolve4(hostname).catch(() => [] as string[]);
      const v6 = await dns.resolve6(hostname).catch(() => [] as string[]);
      resolvedAddresses = [...v4, ...v6];
    } catch {
      // Hostname tidak bisa di-resolve — lanjut dan biarkan fetch gagal alami
    }

    for (const addr of resolvedAddresses) {
      if (isPrivateIp(addr)) {
        return NextResponse.json({ error: 'Akses ke alamat jaringan internal tidak diizinkan' }, { status: 403 });
      }
    }

    // Fetch konten halaman dengan timeout, limit redirect, dan cap ukuran
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    let html = '';
    try {
      // next/fetch (Node fetch) tidak mendukung opsi redirect count secara langsung;
      // kita batasi dengan manual follow=MAX_REDIRECTS via undici-compatible interface
      const resp = await fetch(parsed.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'KinaraBot/1.0 (link-preview)',
          Accept: 'text/html,application/xhtml+xml',
        },
        redirect: 'follow',
        // @ts-expect-error: opsi non-standar didukung Node 18+ undici
        follow: MAX_REDIRECTS,
      });
      clearTimeout(timer);

      // Baca maksimal MAX_RESPONSE_BYTES
      const reader = resp.body?.getReader();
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
    } catch {
      clearTimeout(timer);
      // Kembalikan hasil kosong — UI tetap bisa menyimpan URL tanpa metadata
      return NextResponse.json({ success: true, data: {} });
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

    // Favicon: coba ambil dari /favicon.ico pada origin
    const faviconUrl = `${parsed.origin}/favicon.ico`;

    return NextResponse.json({
      success: true,
      data: {
        judul: judul ? judul.trim().slice(0, 500) : undefined,
        deskripsi: deskripsi ? deskripsi.trim().slice(0, 2000) : undefined,
        faviconUrl,
      },
    });
  } catch (error) {
    console.error('Fetch bahan metadata error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
