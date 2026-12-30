/**
 * Modul: Alur masuk dan keluar SSO Accounts di sisi web.
 * Tanggung jawab: Memulai OIDC lewat Auth.js, membungkus callback-nya (Auth.js menyamakan semua
 *   galat dan membuang `next`), dan mengakhiri sesi Kinara serta Accounts.
 */

import { cookies } from 'next/headers';
import { decode, encode, getToken } from 'next-auth/jwt';
import {
  isAccountsSsoEnabled,
  parseSsoError,
  SSO_PROBE_COOKIE,
  type SsoErrorCode,
} from '@/shared/config/accounts-sso';
import { isAccountsUnavailable } from './accounts-sso';
import { signIn, signOut } from './auth';
import { getSafeSession } from './safe-session';
import { expiredSessionCookie, getAuthSecret, isAuthSessionCookieName, isSecureAuthCookie } from './session-cookies';

export type SsoMode = 'silent' | 'redirect' | 'tab';

/** Dibawa dari titik mulai sampai callback; Auth.js membuang `next` saat gagal. */
export type SsoContext = {
  mode: SsoMode;
  next: string | null;
  requestId: string | null;
  retried: boolean;
};

/** `/` memilih halaman sesuai peran. */
const HOME = '/';
const PROBE_SECONDS = 60;
/** Lebih panjang dari 30 menit yang diberikan Accounts untuk login pertama. */
const CONTEXT_SECONDS = 60 * 60;
/** Login yang ditinggalkan menyisakan cookie; terlalu banyak membuat proxy menolak semua permintaan. */
const MAX_CONTEXTS = 4;
/** Jawaban wajar `prompt=none`: pengguna belum masuk atau belum menautkan NIP di Accounts. */
const NOT_LOGGED_IN = new Set([
  'login_required',
  'interaction_required',
  'account_selection_required',
  'consent_required',
]);

/** Satu cookie per proses masuk, supaya tab yang masuk bersamaan tidak saling menimpa. */
const contextPrefix = () => `${isSecureAuthCookie() ? '__Secure-' : ''}sso_ctx_`;
const contextCookie = (state: string) => contextPrefix() + state.slice(-16);
const secret = () => getAuthSecret()!;

async function setCookie(name: string, value: string, maxAge: number) {
  (await cookies()).set(name, value, { httpOnly: true, sameSite: 'lax', path: '/', secure: isSecureAuthCookie(), maxAge });
}

/**
 * Hapus cookie sesi (semua potongan) yang ditolak database. Hanya route handler yang bisa: `auth()`
 * tanpa argumen membuang Set-Cookie, jadi tanpa ini sesi hidup lagi saat akunnya diaktifkan kembali.
 */
export async function clearSessionCookies() {
  const jar = await cookies();
  for (const { name } of jar.getAll()) if (isAuthSessionCookieName(name)) jar.set(expiredSessionCookie(name));
}

async function readContext(name: string): Promise<SsoContext | null> {
  const token = (await cookies()).get(name)?.value;
  // `decode` melempar untuk cookie yang kedaluwarsa atau diubah.
  const ctx = await decode<SsoContext>({ token, secret: secret(), salt: name }).catch(() => null);
  return ctx && { mode: ctx.mode, next: ctx.next, requestId: ctx.requestId, retried: ctx.retried };
}

/** Location relatif: di balik proxy, `req.url` memuat host internal. */
export function redirectTo(location: string): Response {
  return new Response(null, { status: 302, headers: { location, 'cache-control': 'no-store' } });
}

function completeUrl({ requestId, next }: SsoContext, error?: SsoErrorCode): string {
  const query = { rid: requestId ?? '', ...(next && { next }), ...(error && { error }) };
  return `/auth/sso/complete?${new URLSearchParams(query)}`;
}

/** Kembali ke halaman masuk; tab baru melapor dulu ke tab yang memulainya. */
function toLogin(ctx: SsoContext | null, error?: SsoErrorCode): Response {
  if (ctx?.mode === 'tab' && error) return redirectTo(completeUrl(ctx, error));
  const query = new URLSearchParams({ ...(error && { sso_error: error }), ...(ctx?.next && { next: ctx.next }) });
  return redirectTo(query.size ? `/login?${query}` : '/login');
}

const destination = (ctx: SsoContext | null) => (ctx?.mode === 'tab' ? completeUrl(ctx) : (ctx?.next ?? HOME));

/** Arahkan ke Accounts. Mode `silent` memakai `prompt=none` dan tidak pernah menampilkan halaman Accounts. */
export async function startSso(ctx: SsoContext): Promise<Response> {
  const silent = ctx.mode === 'silent';
  if (silent) await setCookie(SSO_PROBE_COOKIE, '1', PROBE_SECONDS);
  // Auth.js sudah mencatat galatnya ke log sebelum melempar.
  const url: string | null = await signIn(
    'accounts',
    { redirect: false, redirectTo: destination(ctx) },
    silent ? { prompt: 'none' } : undefined,
  ).catch(() => null);
  // Sebagian kegagalan tidak dilempar, tetapi berupa alamat halaman galat Auth.js.
  if (!url?.startsWith(`${process.env.ACCOUNTS_URL}/`)) return toLogin(ctx, 'sso_unavailable');

  // Peramban mengirim cookie yang lebih lama lebih dulu.
  const old = (await cookies()).getAll().filter((cookie) => cookie.name.startsWith(contextPrefix()));
  for (const { name } of old.slice(0, 1 - MAX_CONTEXTS)) await setCookie(name, '', 0);
  const name = contextCookie(new URL(url).searchParams.get('state') ?? '');
  const token = await encode({ token: ctx, secret: secret(), salt: name, maxAge: CONTEXT_SECONDS });
  await setCookie(name, token, CONTEXT_SECONDS);
  return redirectTo(url);
}

const locationOf = (res: Response) => URL.parse(res.headers.get('location') ?? '', 'http://internal.invalid');

/** Auth.js menandai kegagalan callback hanya lewat alamat pengalihannya. */
function isAuthJsFailure(res: Response): boolean {
  const url = locationOf(res);
  return (
    !res.headers.has('location') ||
    (!!url?.searchParams.has('error') && ['/login', '/api/auth/error'].includes(url.pathname))
  );
}

/** Callback `signIn` di auth.config.ts menolak akun tidak layak lewat `/login?sso_error=no_access`. */
function authJsSsoError(res: Response): SsoErrorCode | null {
  const url = locationOf(res);
  return url?.pathname === '/login' ? parseSsoError(url.searchParams.get('sso_error')) : null;
}

/** Bungkus callback OIDC Auth.js. */
export async function finishSso(req: Request, authJsCallback: () => Promise<Response>): Promise<Response> {
  const query = new URL(req.url).searchParams;
  const name = contextCookie(query.get('state') ?? '');
  const ctx = await readContext(name);
  if (ctx) await setCookie(name, '', 0);
  const error = query.get('error');
  if (error !== null) {
    // Tanpa konteks maupun penanda, peramban menolak cookie: /login yang bersih akan memeriksa lagi tanpa henti.
    const expected = NOT_LOGGED_IN.has(error) && (ctx ? ctx.mode === 'silent' : (await cookies()).has(SSO_PROBE_COOKIE));
    // Jawabannya bisa tiba setelah penahan habis.
    if (expected) await setCookie(SSO_PROBE_COOKIE, '1', PROBE_SECONDS);
    return toLogin(ctx, expected ? undefined : 'sso_denied');
  }

  const res = await authJsCallback();
  const noAccess = authJsSsoError(res);
  if (noAccess) {
    // Sesi sah pengguna lain di peramban yang sama tidak ikut terhapus.
    if (!(await getSafeSession())) await clearSessionCookies();
    return toLogin(ctx, noAccess);
  }
  const failed = isAuthJsFailure(res);
  if (failed && !(await getSafeSession())) {
    if (isAccountsUnavailable()) return toLogin(ctx, 'sso_unavailable');
    // Cookie state/PKCE Auth.js habis dalam 15 menit atau tertimpa tab lain; ulangi satu kali.
    return ctx && !ctx.retried ? startSso({ ...ctx, retried: true }) : toLogin(ctx, 'sso_denied');
  }
  await setCookie(SSO_PROBE_COOKIE, '', 0);
  return failed ? redirectTo(destination(ctx)) : res;
}

/**
 * Akhiri sesi Kinara, lalu sesi Accounts bila masuknya lewat SSO. Aplikasi lain yang terbuka tetap
 * terbuka sampai batas sesinya. Saat SSO mati tujuannya tetap `/login` seperti sebelumnya.
 */
export async function logout(req: Request): Promise<Response> {
  const enabled = isAccountsSsoEnabled();
  const loggedOut = enabled ? '/login?logged_out=1' : '/login';
  const { redirect: loggedOutUrl } = await signOut({ redirect: false, redirectTo: loggedOut });
  const token = await getToken({ req, secret: secret(), secureCookie: isSecureAuthCookie() });
  // ID token habis bersama sesi SSO; Accounts menolak petunjuk yang sudah habis.
  if (!enabled || !token?.idToken || Date.now() >= (token.ssoExpiresAt ?? 0)) return redirectTo(loggedOut);
  const query = new URLSearchParams({ id_token_hint: token.idToken, post_logout_redirect_uri: loggedOutUrl });
  return redirectTo(`${process.env.ACCOUNTS_URL}/api/auth/oauth2/end-session?${query}`);
}
