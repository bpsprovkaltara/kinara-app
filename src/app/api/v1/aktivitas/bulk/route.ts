/**
 * Modul: API: /api/v1/aktivitas/bulk
 * Tanggung jawab: Thin HTTP — auth, Zod, composition, unwrap. Logika transaksi di use case/executor.
 */

import { after, NextRequest, NextResponse } from 'next/server';
import { bulkDelegasiSchema } from '@/shared/validations/aktivitas.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import type { AuthSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ValidationError } from '@/core/errors/domain-error';
import { created } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { resolveBulkCreateAktivitasUseCase } from '@/application/composition/aktivitas';
import { resolveAssignmentPushNotifier } from '@/application/composition/assignment-push';
import { sendWhatsappMessages } from '@/application/composition/whatsapp-message';

/**
 * POST /api/v1/aktivitas/bulk
 * Membuat banyak aktivitas sekaligus dari ketua tim ke anggotanya.
 */
export async function POST(request: NextRequest) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) {
    return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
  }

  return withErrorMapping(async () => {
    const body = await request.json();
    const v = bulkDelegasiSchema.safeParse(body);
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    const useCase = resolveBulkCreateAktivitasUseCase();
    const result = unwrap(
      await useCase.execute({
        tasks: v.data.tasks,
        requester: {
          pegawaiId,
          isAdmin: isKepalaOrUmum(session as AuthSession),
        },
      }),
    );

    await invalidatePlanningViews();
    if (result.assignments.length > 0) {
      after(async () => {
        await resolveAssignmentPushNotifier().notify(result.assignments);
        // Setelah push: token mati sudah dibersihkan, jadi pemiliknya beralih ke WhatsApp.
        await sendWhatsappMessages();
      });
    }
    return created(result.data);
  });
}
