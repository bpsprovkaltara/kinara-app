/**
 * Modul: Resolusi session Bearer/cookie.
 * Bearer selalu menang; kegagalan Bearer sengaja tidak boleh turun ke cookie.
 */

import type { Session } from 'next-auth';
import { verifyMobileToken } from './mobile-jwt';

/** Mengubah Authorization Bearer menjadi AuthSession yang kompatibel dengan route web. */
export async function resolveAuthSession(
  authorization: string | null,
  cookieAuth: () => Promise<Session | null>,
  secret = process.env.AUTH_SECRET,
): Promise<Session | null> {
  if (!authorization) return cookieAuth();
  if (authorization.length > 8_256 || !/^Bearer\s+/iu.test(authorization) || !secret) throw new Error('Token Bearer tidak valid');
  const token = authorization.replace(/^Bearer\s+/iu, '').trim();
  if (!token) throw new Error('Token Bearer tidak valid');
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
