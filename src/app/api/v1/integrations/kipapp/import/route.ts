/**
 * Modul: API: /api/v1/integrations/kipapp/import
 * Tanggung jawab: Route handler REST; auth + policy PPK/ADMIN_HR/Ketua Tim aktif +
 * pembatasan ketat payload per `timkerjaid` untuk Ketua Tim + service impor KIPAPP.
 * Entri divalidasi per entri oleh pipeline sehingga hasil bisa PARTIAL;
 * invalidasi cache dilakukan service setelah write commit.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { kipappImportSchema } from '@/shared/validations/kipapp.validation';
import { resolveKipappImportService } from '@/application/composition/kipapp';
import {
  filterKipappPayloadByAuthorizedTeams,
  narrowKipappImportAccessForTim,
  resolveKipappImportAccess,
} from '@/application/services/kipapp/kipapp-import-scope-policy';
import { ValidationError } from '@/application/errors/ValidationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** POST — Mengimpor payload KIPAPP (PPK/ADMIN_HR penuh; Ketua Tim aktif terbatas pada timnya). */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Tolak sejak awal bila bukan PPK/ADMIN_HR maupun Ketua Tim aktif bertaut KIPAPP.
    const access = await resolveKipappImportAccess(prisma, session);

    // Body bukan JSON diperlakukan sama dengan envelope invalid (400), bukan 500.
    const body: unknown = await request.json().catch(() => null);
    const parsed = kipappImportSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError('Validation failed', parsed.error.errors);
    }

    const { timId, ...importFields } = parsed.data;
    let effectivePayload = importFields.payload;
    let allowedKipappTimIds: ReadonlySet<string> | undefined;
    let filteredOutCount = 0;

    if (access.mode === 'scoped') {
      allowedKipappTimIds = narrowKipappImportAccessForTim(access, timId);
      const filtered = filterKipappPayloadByAuthorizedTeams(
        importFields.payload,
        allowedKipappTimIds,
      );
      effectivePayload = filtered.allowedPayload;
      filteredOutCount = filtered.filteredOutCount;
    }

    const rawResult = await resolveKipappImportService().importPayload({
      ...importFields,
      payload: effectivePayload,
      createdById: session.user?.id,
      ...(allowedKipappTimIds ? { allowedKipappTimIds } : {}),
    });

    const result =
      filteredOutCount > 0
        ? {
            ...rawResult,
            warnings: [
              ...rawResult.warnings,
              `${filteredOutCount} entri di luar cakupan tim Anda diabaikan.`,
            ],
          }
        : rawResult;

    // Shape dipertahankan: success bisa false bila pipeline mengembalikan status ERROR.
    return NextResponse.json({ success: result.status !== 'ERROR', data: result }, { status: 201 });
  });
}
