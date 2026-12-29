/**
 * Modul: orkestrasi snapshot dan incremental Menara.
 * HTTP dilakukan tanpa transaksi; repository melakukan fencing lease saat write.
 */
import type { IMenaraSyncRepository, SyncCounters, SyncInspection } from '@/core/repositories/IMenaraSyncRepository';
import type { MenaraClient } from '@/infrastructure/menara/menara-client';

export class MenaraSyncError extends Error { constructor(public readonly code: string, message: string) { super(message); this.name = 'MenaraSyncError'; } }
const empty = (): SyncCounters => ({ created: 0, adopted: 0, updated: 0, deactivated: 0, unchanged: 0, unknownTombstones: 0, conflicts: 0 });
const add = (a: SyncCounters, b: SyncCounters): SyncCounters => Object.fromEntries(Object.keys(a).map((key) => [key, a[key as keyof SyncCounters] + b[key as keyof SyncCounters]])) as SyncCounters;

/** Menjalankan sync dengan lease tunggal untuk manual, cron, dan dry-run. */
export class MenaraSyncService {
  constructor(private readonly repository: IMenaraSyncRepository, private readonly client: Pick<MenaraClient, 'getChanges' | 'getSnapshotPage'>, private readonly leaseTtlMs = 60_000) {}

  async runIncremental() {
    const lease = await this.repository.acquireLease('incremental', this.leaseTtlMs);
    try {
      if (lease.cursor === null) throw new MenaraSyncError('INITIAL_SNAPSHOT_REQUIRED', 'Jalankan snapshot awal terlebih dahulu');
      let cursor = lease.cursor; let pages = 0; let counters = empty();
      while (true) {
        const page = await this.client.getChanges(cursor); pages += 1;
        counters = add(counters, await this.repository.applyIncrementalPage(lease.token, page.changes, page.nextCursor));
        cursor = page.nextCursor; await this.repository.renewLease(lease.token, this.leaseTtlMs);
        if (!page.hasMore) break;
      }
      const summary = { mode: 'incremental' as const, dryRun: false, fromCursor: lease.cursor, toCursor: cursor, ...counters, pages };
      await this.repository.complete(lease.token, { cursor, summary }); return summary;
    } catch (error) { await this.repository.fail(lease.token, this.safeError(error)); throw error; }
  }

  async runSnapshot({ dryRun }: { dryRun: boolean }) {
    const lease = await this.repository.acquireLease('snapshot', this.leaseTtlMs);
    try {
      let afterId: string | undefined; let anchor: string | undefined; let pages = 0; let counters = empty();
      const seenIds: string[] = []; const snapshotPages: Awaited<ReturnType<typeof this.client.getSnapshotPage>>['pegawai'][] = [];
      const inspection: SyncInspection = { unmatchedUnits: [], identityConflicts: [], emailConflicts: [] };
      while (true) {
        const page = await this.client.getSnapshotPage({ afterId, snapshotCursor: anchor });
        anchor ??= page.snapshotCursor; pages += 1; seenIds.push(...page.pegawai.map((item) => item.id));
        snapshotPages.push(page.pegawai);
        const checked = await this.repository.inspectSnapshot(page.pegawai);
        inspection.unmatchedUnits.push(...checked.unmatchedUnits); inspection.identityConflicts.push(...checked.identityConflicts);
        inspection.emailConflicts.push(...(checked.emailConflicts ?? []));
        await this.repository.renewLease(lease.token, this.leaseTtlMs);
        if (!page.hasMore) break; afterId = page.nextAfterId ?? undefined;
      }
      const allRecords = snapshotPages.flat();
      const sourceCounts = new Map<string, number>(); const nipSources = new Map<string, Set<string>>(); const emailSources = new Map<string, Set<string>>();
      for (const record of allRecords) {
        sourceCounts.set(record.id, (sourceCounts.get(record.id) ?? 0) + 1);
        const nipSet = nipSources.get(record.nip) ?? new Set<string>(); nipSet.add(record.id); nipSources.set(record.nip, nipSet);
        const emailSet = emailSources.get(record.email) ?? new Set<string>(); emailSet.add(record.id); emailSources.set(record.email, emailSet);
      }
      for (const record of allRecords) {
        if ((sourceCounts.get(record.id) ?? 0) > 1 || (nipSources.get(record.nip)?.size ?? 0) > 1) inspection.identityConflicts.push({ menaraPegawaiId: record.id, nip: record.nip });
        if ((emailSources.get(record.email)?.size ?? 0) > 1) inspection.emailConflicts.push(record.email);
      }
      inspection.identityConflicts = [...new Map(inspection.identityConflicts.map((item) => [`${item.menaraPegawaiId}:${item.nip}`, item])).values()];
      inspection.emailConflicts = [...new Set(inspection.emailConflicts)];
      // Hanya snapshot pertama yang wajib bersih; sesudahnya konflik dicatat per pegawai agar tidak menahan yang lain.
      if (!dryRun && lease.cursor === null && (inspection.unmatchedUnits.length || inspection.identityConflicts.length || inspection.emailConflicts.length)) throw new MenaraSyncError('SNAPSHOT_VALIDATION_FAILED', 'Mapping unit atau identitas snapshot belum valid');
      if (!dryRun) {
        for (const pegawai of snapshotPages) {
          counters = add(counters, await this.repository.applySnapshotPage(lease.token, pegawai));
          await this.repository.renewLease(lease.token, this.leaseTtlMs);
        }
        counters.deactivated += await this.repository.reconcileSnapshot(lease.token, seenIds);
        await this.repository.renewLease(lease.token, this.leaseTtlMs);
        let drainCursor = anchor!;
        while (true) {
          const changePage = await this.client.getChanges(drainCursor); pages += 1;
          counters = add(counters, await this.repository.applyIncrementalPage(lease.token, changePage.changes, changePage.nextCursor, { publishCursor: false }));
          drainCursor = changePage.nextCursor;
          await this.repository.renewLease(lease.token, this.leaseTtlMs);
          if (!changePage.hasMore) break;
        }
        anchor = drainCursor;
      }
      const summary = { mode: 'snapshot' as const, dryRun, fromCursor: lease.cursor, toCursor: anchor ?? lease.cursor, ...counters, pages, ...inspection };
      await this.repository.complete(lease.token, { cursor: dryRun ? undefined : anchor, summary, recordSuccess: !dryRun }); return summary;
    } catch (error) { await this.repository.fail(lease.token, this.safeError(error)); throw error; }
  }

  /** Kode teknis saja; pesan error bisa memuat data pegawai. */
  private safeError(error: unknown) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
    return /^[A-Z][A-Z0-9_]*$/.test(code) ? code : 'MENARA_SYNC_FAILED';
  }
}
