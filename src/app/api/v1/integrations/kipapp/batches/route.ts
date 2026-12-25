/**
 * Modul: API: /api/v1/integrations/kipapp/batches
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ok } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isKepalaOrUmum(session)) throw new AuthorizationError('Forbidden');

    const sp = request.nextUrl.searchParams;
    const scope = sp.get('scope') || undefined;
    const status = sp.get('status') || undefined;
    const limit = Math.min(parseInt(sp.get('limit') || '20', 10), 100);

    // Raw Prisma query dipertahankan — tidak ada use case untuk domain ini.
    const batches = await prisma.kipappImportBatch.findMany({
      where: { ...(scope ? { scope } : {}), ...(status ? { status } : {}) },
      orderBy: { startedAt: 'desc' },
      take: limit,
      include: {
        _count: { select: { payloads: true } },
        payloads: {
          orderBy: { receivedAt: 'desc' },
          select: {
            id: true,
            processStatus: true,
            processedAt: true,
            errorMessage: true,
            externalKey: true,
          },
        },
      },
    });

    return ok(batches, { total: batches.length });
  });
}
