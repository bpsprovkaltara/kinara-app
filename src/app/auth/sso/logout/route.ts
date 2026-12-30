/**
 * Tombol Keluar. GET, karena CSP `form-action 'self'` memblokir pengalihan form POST ke Accounts;
 * prefetch dan situs lain ditolak supaya tidak bisa mengeluarkan pengguna.
 */

import type { NextRequest } from 'next/server';
import { logout, redirectTo } from '@/infrastructure/auth/sso-flow';
import { isDocumentNavigation } from '@/shared/config/accounts-sso';

export async function GET(req: NextRequest) {
  if (!isDocumentNavigation(req)) return new Response(null, { status: 204 });
  // Peramban lama tidak mengirim Sec-Fetch-Site; pakai asal halamannya.
  const referer = URL.parse(req.headers.get('referer') ?? '');
  const appUrl = URL.parse(process.env.AUTH_URL || process.env.NEXTAUTH_URL || '');
  const site = req.headers.get('sec-fetch-site') || (referer && referer.origin === appUrl?.origin ? 'same-origin' : null);
  if (site !== 'same-origin' && site !== 'none') return redirectTo('/');
  return logout(req);
}
