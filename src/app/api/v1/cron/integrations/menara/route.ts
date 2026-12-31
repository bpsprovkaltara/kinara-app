/** Modul: cron Menara (`?mode=snapshot` untuk rekonsiliasi harian); hanya x-cron-secret dan tidak membaca cookie sesi. */
import { NextRequest, NextResponse } from 'next/server';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';
import { resolveMenaraSyncService } from '@/application/composition/menara-sync';
import { revokeIneligibleDriveConnections } from '@/application/composition/google-drive';
import { ok } from '@/interface-adapters/http/api-response';
import { menaraCronModeSchema } from '@/shared/validations/menara-sync.validation';

export async function POST(request: NextRequest) {
  if (!isValidCronSecret(request.headers.get('x-cron-secret'))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const mode = menaraCronModeSchema.safeParse(request.nextUrl.searchParams.get('mode') ?? 'incremental');
  if (!mode.success) return NextResponse.json({ error: 'Mode sinkronisasi tidak valid', code: 'VALIDATION_ERROR' }, { status: 400 });
  try {
    const service = resolveMenaraSyncService();
    if (mode.data === 'incremental') return ok(await service.runIncremental());
    // Balasan cron tersimpan di log penjadwal: jangan sertakan NIP dan email.
    const { unmatchedUnits: _units, identityConflicts: _identities, emailConflicts: _emails, ...summary } = await service.runSnapshot({ dryRun: false });
    return ok(summary);
  }
  catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'MENARA_SYNC_FAILED';
    return NextResponse.json({ error: code === 'SYNC_ALREADY_RUNNING' ? 'Sinkronisasi Menara sedang berjalan' : 'Sinkronisasi Menara gagal', code }, { status: code === 'SYNC_ALREADY_RUNNING' ? 409 : code === 'INITIAL_SNAPSHOT_REQUIRED' ? 400 : 502 });
  } finally {
    // Sinkronisasi yang gagal di tengah jalan bisa sudah menonaktifkan sebagian pegawai.
    await revokeIneligibleDriveConnections();
  }
}
