/**
 * Modul: status dan pemicu manual sinkronisasi Menara.
 * Hanya Kepala/Bagian Umum; snapshot live membutuhkan confirm eksplisit.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { getMenaraSyncStatus, resolveMenaraSyncService } from '@/application/composition/menara-sync';
import { revokeIneligibleDriveConnections } from '@/application/composition/google-drive';
import { menaraSyncRequestSchema } from '@/shared/validations/menara-sync.validation';
import { ok } from '@/interface-adapters/http/api-response';

function forbidden(session: Awaited<ReturnType<typeof auth>>) {
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isKepalaOrUmum(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  return null;
}

function syncError(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'MENARA_SYNC_FAILED';
  const status = code === 'SYNC_ALREADY_RUNNING' ? 409 : code === 'INITIAL_SNAPSHOT_REQUIRED' || code === 'SNAPSHOT_VALIDATION_FAILED' ? 400 : 502;
  return NextResponse.json({ error: code === 'SYNC_ALREADY_RUNNING' ? 'Sinkronisasi Menara sedang berjalan' : 'Sinkronisasi Menara gagal', code }, { status });
}

export async function GET() {
  const session = await auth(); const denied = forbidden(session); if (denied) return denied;
  return ok(await getMenaraSyncStatus());
}

export async function POST(request: NextRequest) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  const denied = forbidden(session); if (denied) return denied;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Body JSON tidak valid', code: 'VALIDATION_ERROR' }, { status: 400 }); }
  const parsed = menaraSyncRequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Body sinkronisasi tidak valid', code: 'VALIDATION_ERROR', details: parsed.error.flatten() }, { status: 400 });
  try {
    const service = resolveMenaraSyncService();
    const result = parsed.data.mode === 'incremental'
      ? await service.runIncremental()
      : await service.runSnapshot({ dryRun: 'dryRun' in parsed.data });
    return ok(result);
  } catch (error) { return syncError(error); } finally {
    // Sinkronisasi yang gagal di tengah jalan bisa sudah menonaktifkan sebagian pegawai.
    if (!('dryRun' in parsed.data)) await revokeIneligibleDriveConnections();
  }
}
