/**
 * Mulai masuk lewat Accounts: `mode=silent` memeriksa sesi tanpa interaksi, `mode=tab` untuk tab
 * baru, selain itu redirect.
 */

import type { NextRequest } from 'next/server';
import { withAccountsDeadline } from '@/infrastructure/auth/accounts-sso';
import { getSafeSession } from '@/infrastructure/auth/safe-session';
import { redirectTo, startSso } from '@/infrastructure/auth/sso-flow';
import { isAccountsSsoEnabled, isDocumentNavigation, sanitizeRequestId } from '@/shared/config/accounts-sso';
import { sanitizeInternalPath } from '@/shared/validations/internal-path.validation';

export async function GET(req: NextRequest) {
  // Router Next.js mengulang sebagai navigasi penuh bila balasannya bukan RSC.
  if (!isDocumentNavigation(req)) return new Response(null, { status: 204 });
  if (!isAccountsSsoEnabled()) return redirectTo('/login?local=1');
  const query = req.nextUrl.searchParams;
  const rawMode = query.get('mode');
  const requestId = rawMode === 'tab' ? sanitizeRequestId(query.get('rid')) : null;
  const mode = rawMode === 'silent' ? 'silent' : requestId ? 'tab' : 'redirect';
  const next = sanitizeInternalPath(query.get('next'));
  // Proxy hanya membaca token; sesi yang sah menurut database tidak perlu ke Accounts.
  if (mode === 'silent' && (await getSafeSession())) return redirectTo(next ?? '/');
  return withAccountsDeadline(() => startSso({ mode, next, requestId, retried: false }));
}
