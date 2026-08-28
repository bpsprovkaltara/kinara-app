/**
 * Modul: API: /api/v1/bahan/fetch-metadata
 * Tanggung jawab: Fetch OpenGraph / judul / favicon dari URL yang diberikan.
 *
 * KEAMANAN (SSRF protection — wajib):
 *   - Hanya izinkan skema http/https.
 *   - Tolak IP literal dan hostname yang resolve ke rentang
 *     privat/loopback/link-local — divalidasi ulang pada SETIAP hop redirect.
 *   - Batasi ukuran respons (1MB) dan timeout fetch (5 detik).
 *   - Batasi jumlah redirect (maksimal 3) via redirect manual.
 *   - Endpoint memerlukan sesi autentikasi.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { assertPublicHostname } from '@/infrastructure/fetch/url-ssrf-guard';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

// Timeout fetch metadata URL (ms)
const FETCH_TIMEOUT_MS = 5_000;
// Batas ukuran respons yang akan dibaca (1MB)
const MAX_RESPONSE_BYTES = 1_024 * 1_024;
// Batas redirect yang diikuti
const MAX_REDIRECTS = 3;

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

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new ValidationError('Hanya URL http/https yang diizinkan');
    }

    // Validasi SSRF: IP literal ditolak, hostname harus resolve ke alamat publik
    await assertPublicHostname(parsed.hostname);

    // Fetch konten halaman dengan timeout, limit redirect, dan cap ukuran.
    // Redirect diikuti MANUAL: mode redirect otomatis undici akan mengikuti
    // redirect ke jaringan internal tanpa pernah divalidasi ulang — setiap hop
    // divalidasi skema + hostname publik dulu di sini.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    let html = '';
    try {
      let current = parsed;
      let finalResp: Response | undefined;
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const resp = await fetch(current.toString(), {
          signal: controller.signal,
          headers: {
            'User-Agent': 'KinaraBot/1.0 (link-preview)',
            Accept: 'text/html,application/xhtml+xml',
          },
          redirect: 'manual',
        });
        const location = resp.headers.get('location');
        if (!(resp.status >= 300 && resp.status < 400) || !location) {
          finalResp = resp;
          break;
        }
        // Masih redirect pada hop terakhir → batas terlampaui → gagal (fail-closed)
        if (hop === MAX_REDIRECTS) break;

        // Relative location di-resolve terhadap URL hop saat ini
        const next = new URL(location, current);
        if (next.protocol !== 'http:' && next.protocol !== 'https:') {
          throw new AuthorizationError(
            'Akses ke alamat jaringan internal tidak diizinkan',
          );
        }
        await assertPublicHostname(next.hostname);
        current = next;
      }
      clearTimeout(timer);

      if (finalResp) {
        // Baca maksimal MAX_RESPONSE_BYTES
        const reader = finalResp.body?.getReader();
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
      } else {
        // Batas redirect terlampaui tanpa respons final — sama seperti kegagalan
        // jaringan: hasil kosong agar UI tetap bisa menyimpan URL
        return ok({});
      }
    } catch (err) {
      clearTimeout(timer);
      // Pelanggaran SSRF diteruskan agar dipetakan 403, bukan ditelan
      if (err instanceof AuthorizationError) throw err;
      // Fetch gagal (timeout/jaringan/redirect malformed) — kembalikan hasil
      // kosong agar UI tetap bisa menyimpan URL
      return ok({});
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

    return ok({
      judul: judul ? judul.trim().slice(0, 500) : undefined,
      deskripsi: deskripsi ? deskripsi.trim().slice(0, 2000) : undefined,
      faviconUrl,
    });
  });
}
