/**
 * Modul: autentikasi kunci Sync API. Hanya Authorization Bearer; cookie login ditolak.
 * Jangan log header atau kunci.
 */
import type { NextRequest } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  hashesEqual,
  hashSyncApiKey,
  parseBearerToken,
  SYNC_API_SCOPE_TIM_READ,
} from '@/infrastructure/auth/sync-api-key';

export type SyncApiPrincipal = { clientId: string; name: string; scopes: string[] };

export async function authenticateSyncApiRequest(
  request: NextRequest,
  requiredScope: string = SYNC_API_SCOPE_TIM_READ,
): Promise<{ ok: true; principal: SyncApiPrincipal } | { ok: false; status: 401 | 403 }> {
  const token = parseBearerToken(request.headers.get('authorization'));
  if (!token || !token.startsWith('knr_')) return { ok: false, status: 401 };
  const prefix = token.slice(0, 12);
  const client = await prisma.syncApiClient.findFirst({
    where: { keyPrefix: prefix, deletedAt: null },
  });
  if (!client || !hashesEqual(client.keyHash, hashSyncApiKey(token))) return { ok: false, status: 401 };
  if (client.revokedAt) return { ok: false, status: 401 };
  if (client.expiresAt && client.expiresAt.getTime() <= Date.now()) return { ok: false, status: 401 };
  if (!client.scopes.includes(requiredScope)) return { ok: false, status: 403 };
  return { ok: true, principal: { clientId: client.id, name: client.name, scopes: client.scopes } };
}
