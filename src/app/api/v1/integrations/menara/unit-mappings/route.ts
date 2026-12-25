/** Modul: pengelolaan crosswalk unit Menara ke unit Kinara oleh Kepala/Bagian Umum. */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { saveMenaraUnitMappings } from '@/application/composition/menara-sync';
import { menaraUnitMappingsSchema } from '@/shared/validations/menara-sync.validation';
import { ok } from '@/interface-adapters/http/api-response';

export async function PUT(request: NextRequest) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isKepalaOrUmum(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Body JSON tidak valid', code: 'VALIDATION_ERROR' }, { status: 400 }); }
  const parsed = menaraUnitMappingsSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Mapping unit tidak valid', code: 'VALIDATION_ERROR', details: parsed.error.flatten() }, { status: 400 });
  try { return ok(await saveMenaraUnitMappings(parsed.data.mappings)); }
  catch (error) {
    if (error instanceof Error && error.message === 'UNIT_KERJA_NOT_FOUND') return NextResponse.json({ error: 'Unit kerja target tidak ditemukan', code: 'NOT_FOUND' }, { status: 404 });
    return NextResponse.json({ error: 'Mapping unit gagal', code: 'CONFLICT' }, { status: 409 });
  }
}
