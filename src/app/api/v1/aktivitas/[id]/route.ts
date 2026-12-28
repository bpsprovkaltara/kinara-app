/**
 * Modul: API: /api/v1/aktivitas/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { after, NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveAktivitasRepository,
  resolveUpdateAktivitasUseCase,
  resolveDeleteAktivitasUseCase,
} from '@/application/composition/aktivitas';
import { resolveKipappKirimService } from '@/application/composition/kipapp';
import { sendWhatsappMessages } from '@/application/composition/whatsapp-message';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { updateAktivitasSchema } from '@/shared/validations/aktivitas.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import type { AuthSession } from '@/interface-adapters/http/session';

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource. */
export async function GET(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth() as AuthSession | null;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;

    // Scope domain fail-closed: session tanpa pegawai → tidak menemukan apa pun.
    const pegawai = session.user?.pegawai;
    const scope = {
      pegawaiId: pegawai?.id ?? '__no_pegawai__',
      role: pegawai?.role ?? '',
      unitKerjaId: pegawai?.unitKerja?.id ?? null,
    };

    const repo = resolveAktivitasRepository();
    const aktivitas = await repo.findByIdInScope(id, scope);
    if (!aktivitas) throw new NotFoundError('Aktivitas tidak ditemukan');
    const kipappSummary = pegawai?.id
      ? (await resolveKipappKirimService().summarizeForAktivitasList([id], pegawai.id)).get(id)
      : undefined;
    // `statusTautan` aditif (M2): turunan, sehingga tidak ada di props entity.
    return ok({
      ...aktivitas.toJSON(),
      statusTautan: aktivitas.statusTautan,
      ...(kipappSummary ? { kipappDelivery: kipappSummary } : {}),
    });
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    // getPegawaiIdFromSession mengambil ID dari shape session yang telah di-augmentasi NextAuth.
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { evaluateAktivitasAccessPolicy } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const body = await request.json();
    const v = updateAktivitasSchema.safeParse(body);
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }
    if (Object.keys(v.data).length === 0) {
      throw new ValidationError('Minimal satu field harus dikirim untuk mengubah aktivitas');
    }
    const useCase = resolveUpdateAktivitasUseCase();
    const { startDate, dueDate, completedAt, ...rest } = v.data;
    const result = unwrap(await useCase.execute({
      id,
      data: {
        ...rest,
        startDate: startDate === null ? null : startDate ? new Date(startDate) : undefined,
        dueDate: dueDate === null ? null : dueDate ? new Date(dueDate) : undefined,
        completedAt: completedAt === null ? null : completedAt ? new Date(completedAt) : undefined,
      },
      olehKetua: decision.context?.isKetua,
    }));
    if (rest.status === 'REVISI') after(sendWhatsappMessages);
    // `statusTautan` aditif (M2), konsisten dengan GET [id].
    return ok(result.aktivitas ? { ...result.aktivitas.toJSON(), statusTautan: result.aktivitas.statusTautan } : undefined);
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    // getPegawaiIdFromSession mengambil ID dari shape session yang telah di-augmentasi NextAuth.
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { evaluateAktivitasAccessPolicy } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const useCase = resolveDeleteAktivitasUseCase();
    const result = unwrap(await useCase.execute({ id }));
        return NextResponse.json({ success: true });
  });
}
