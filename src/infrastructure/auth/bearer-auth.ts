/**
 * Modul: Resolusi session Bearer/cookie.
 * Bearer selalu menang; kegagalan Bearer sengaja tidak boleh turun ke cookie.
 */

import type { Session } from 'next-auth';
import { verifyMobileToken } from './mobile-jwt';
import { AppError } from '@/application/errors/AppError';

/** Mengubah Authorization Bearer menjadi AuthSession yang kompatibel dengan route web. */
export async function resolveAuthSession(
  authorization: string | null,
  cookieAuth: () => Promise<Session | null>,
  secret = process.env.AUTH_SECRET,
): Promise<Session | null> {
  if (!authorization) return cookieAuth();
  // Bearer invalid dipetakan ke AUTHENTICATION_ERROR (401) agar klien mobile
  // memacu re-login, bukan 500 INTERNAL_SERVER_ERROR polos.
  if (authorization.length > 8_256 || !/^Bearer\s+/iu.test(authorization) || !secret) throw new AppError('AUTHENTICATION_ERROR', 'Token Bearer tidak valid');
  const token = authorization.replace(/^Bearer\s+/iu, '').trim();
  if (!token) throw new AppError('AUTHENTICATION_ERROR', 'Token Bearer tidak valid');
  const payload = await verifyMobileToken(token, { secret });

  return {
    user: {
      id: payload.id,
      email: payload.email,
      name: payload.name,
      image: payload.image ?? undefined,
      pegawai: payload.pegawai,
    },
    expires: new Date(payload.exp * 1000).toISOString(),
  };
}
