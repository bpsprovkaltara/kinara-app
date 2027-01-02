/**
 * Modul: Penjaga route tulis milik pegawai.
 * Tanggung jawab: Menolak auditor, sesi kosong, dan sesi tanpa pegawai, lalu memvalidasi isi JSON.
 */

import { NextRequest, NextResponse } from 'next/server';
import type { z } from 'zod';
import { auth } from '@/infrastructure/auth/auth';
import { ValidationError } from '@/application/errors/ValidationError';
import { auditorWriteDenial } from './auditor-write-denial';
import { getPegawaiIdFromSession } from './session';

export async function requirePegawaiWrite(): Promise<
  { pegawaiId: string; denied?: undefined } | { denied: NextResponse }
> {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return { denied: auditorDenial };
  if (!session) return { denied: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const pegawaiId = getPegawaiIdFromSession(session);
  return pegawaiId
    ? { pegawaiId }
    : { denied: NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 }) };
}

export async function parseJsonBody<Schema extends z.ZodTypeAny>(
  request: NextRequest,
  schema: Schema,
): Promise<z.output<Schema>> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new ValidationError('Data tidak valid', parsed.error.errors);
  return parsed.data;
}
