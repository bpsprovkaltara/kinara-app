/**
 * Modul: API: /api/v1/integrations/kipapp/import
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { kipappImportSchema } from '@/shared/validations/kipapp.validation';
import { importKipappPayload } from '@/application/services/kipapp/kipapp-import-service';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';

function hasAdminRole(session: { user?: { pegawai?: { role?: string } } }): boolean {
  const role = session.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR';
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = kipappImportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.errors },
        { status: 400 },
      );
    }

    const result = await importKipappPayload(prisma, {
      scope: parsed.data.scope,
      source: parsed.data.source,
      payload: parsed.data.payload,
      externalKey: parsed.data.externalKey,
      createdById: session.user?.id,
    });

    await invalidatePlanningViews();

    return NextResponse.json({ success: result.status !== 'ERROR', data: result }, { status: 201 });
  } catch (error) {
    console.error('KIPAPP import error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
