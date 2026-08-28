/** Modul: cron incremental Menara; hanya x-cron-secret dan tidak membaca cookie sesi. */
import { NextRequest, NextResponse } from 'next/server';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';
import { resolveMenaraSyncService } from '@/application/composition/menara-sync';
import { ok } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

export async function POST(request: NextRequest) {
  // Gate cron WAJIB fail-closed sebelum wrapper — tanpa secret valid tidak
  // ada eksekusi sinkronisasi apa pun.
  if (!isValidCronSecret(request.headers.get('x-cron-secret'))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  // Bentuk error 409/400/502 + code upstream adalah kontrak snapshot plan 009
  // — dipertahankan manual di dalam wrapper V2.
  return withErrorMapping(async () => {
    try { return ok(await resolveMenaraSyncService().runIncremental()); }
    catch (error) {
      const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'MENARA_SYNC_FAILED';
      return NextResponse.json({ error: code === 'SYNC_ALREADY_RUNNING' ? 'Sinkronisasi Menara sedang berjalan' : 'Sinkronisasi Menara gagal', code }, { status: code === 'SYNC_ALREADY_RUNNING' ? 409 : code === 'INITIAL_SNAPSHOT_REQUIRED' ? 400 : 502 });
    }
  });
}
