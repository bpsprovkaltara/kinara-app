/**
 * Modul: API: /api/v1/rk-anggota/[id]/anggota
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { after, NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveAnggotaRKAnggotaRepository,
  resolveAddAnggotaRKAnggotaUseCase,
} from '@/application/composition/rk-anggota';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { AddAnggotaRKAnggotaSchema } from '@/shared/validations/rk-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { evaluateRKAnggotaAccessPolicy } from '@/application/policies/access-rk-anggota-policy';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { resolveAssignmentPushNotifier } from '@/application/composition/assignment-push';
import { sendWhatsappMessages } from '@/application/composition/whatsapp-message';

type Params = { params: Promise<{ id: string }> };

/** GET — Daftar/filter resource. */
export async function GET(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) throw new AuthorizationError('Forbidden');

    const repo = resolveAnggotaRKAnggotaRepository();
    const anggota = await repo.list(id);
    return ok(anggota.map((a) => a.toJSON()));
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed || !decision.context?.isKetua) {
      throw new AuthorizationError('Forbidden');
    }

    const body = await request.json();
    const validation = AddAnggotaRKAnggotaSchema.safeParse(body);
    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const useCase = resolveAddAnggotaRKAnggotaUseCase();
    const result = unwrap(await useCase.execute({
      rkAnggotaId: id,
      pegawaiIds: validation.data.pegawaiIds,
    }));

    if (result.addedPegawaiIds.length > 0) {
      after(async () => {
        await resolveAssignmentPushNotifier().notify([{
          rkAnggotaId: id,
          pegawaiIds: result.addedPegawaiIds,
        }]);
        // Setelah push: token mati sudah dibersihkan, jadi pemiliknya beralih ke WhatsApp.
        await sendWhatsappMessages();
      });
    }

    return created(result.anggota?.map((a) => a.toJSON()));
  });
}
