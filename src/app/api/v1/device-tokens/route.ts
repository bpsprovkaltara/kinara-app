/**
 * Modul: API /api/v1/device-tokens.
 * Tanggung jawab: Registrasi dan pencabutan token push milik pegawai session.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import {
  resolveDeleteDeviceTokenUseCase,
  resolveRegisterDeviceTokenUseCase,
} from '@/application/composition/device-token';
import { ValidationError } from '@/application/errors/ValidationError';
import { ok } from '@/interface-adapters/http/api-response';
import { requirePegawaiId } from '@/interface-adapters/http/session';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import {
  DeleteDeviceTokenSchema,
  RegisterDeviceTokenSchema,
} from '@/shared/validations/device-token.validation';

async function parseBody(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ValidationError('Payload JSON tidak valid');
  }
}

/** POST — Upsert token dan pindahkan kepemilikan ke pegawai session bila diperlukan. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = requirePegawaiId(session);
    const parsed = RegisterDeviceTokenSchema.safeParse(await parseBody(request));
    if (!parsed.success) {
      throw new ValidationError('Payload device token tidak valid', parsed.error.errors);
    }

    const result = unwrap(await resolveRegisterDeviceTokenUseCase().execute({
      pegawaiId,
      ...parsed.data,
    }));

    return ok(result);
  });
}

/** DELETE — Hapus token hanya bila masih dimiliki pegawai session. */
export async function DELETE(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = requirePegawaiId(session);
    const parsed = DeleteDeviceTokenSchema.safeParse(await parseBody(request));
    if (!parsed.success) {
      throw new ValidationError('Payload device token tidak valid', parsed.error.errors);
    }

    const result = unwrap(await resolveDeleteDeviceTokenUseCase().execute({
      pegawaiId,
      token: parsed.data.token,
    }));

    return ok(result);
  });
}
