/**
 * Modul: persistensi profil pegawai hasil sinkronisasi Menara.
 * Semua mutasi halaman memakai transaksi dan fencing lease yang sama dengan cursor.
 */
import { randomBytes } from 'node:crypto';
import type { Prisma, PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { IMenaraSyncRepository, MenaraPegawaiRecord, MenaraSyncConflict, SyncCounters, SyncInspection } from '@/core/repositories/IMenaraSyncRepository';
import { LOGIN_ELIGIBLE_EMPLOYEE_STATUSES } from '@/core/policies/login-eligibility';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';
import { MenaraLeaseConflictError, PrismaMenaraSyncLeaseRepository } from './PrismaMenaraSyncLeaseRepository';

const passwordHasher = new BunPasswordHasher();

export class MenaraIdentityConflictError extends Error { readonly code = 'MENARA_IDENTITY_CONFLICT'; }
export class MenaraUnitMappingError extends Error { readonly code = 'MENARA_UNIT_UNMAPPED'; }
export class MenaraEmailConflictError extends Error { readonly code = 'MENARA_EMAIL_CONFLICT'; }
export class MenaraNipBpsConflictError extends Error { readonly code = 'MENARA_NIP_BPS_CONFLICT'; }
export class MenaraEmptySnapshotError extends Error { readonly code = 'MENARA_EMPTY_SNAPSHOT'; }
type RecordConflict = MenaraIdentityConflictError | MenaraUnitMappingError | MenaraEmailConflictError | MenaraNipBpsConflictError;
/** Semuanya dilempar sebelum ada penulisan, jadi aman ditangkap di dalam transaksi. */
const isRecordConflict = (error: unknown): error is RecordConflict =>
  error instanceof MenaraIdentityConflictError || error instanceof MenaraUnitMappingError || error instanceof MenaraEmailConflictError || error instanceof MenaraNipBpsConflictError;
const counters = (): SyncCounters => ({ created: 0, adopted: 0, updated: 0, deactivated: 0, unchanged: 0, unknownTombstones: 0, conflicts: 0 });

/** Repository konkret untuk mapping, identity binding, tombstone, dan cursor atomik. */
export class PrismaMenaraSyncRepository implements IMenaraSyncRepository {
  private readonly leases: PrismaMenaraSyncLeaseRepository;
  constructor(private readonly prisma: PrismaClient) { this.leases = new PrismaMenaraSyncLeaseRepository(prisma); }
  acquireLease(mode: 'snapshot' | 'incremental', ttlMs: number) { return this.leases.acquireLease(mode, ttlMs); }
  renewLease(token: string, ttlMs: number) { return this.leases.renewLease(token, ttlMs); }
  complete(token: string, input: { cursor?: string; summary: unknown; recordSuccess?: boolean }) { return this.leases.complete(token, input); }
  fail(token: string, safeError: string) { return this.leases.fail(token, safeError); }

  async inspectSnapshot(records: MenaraPegawaiRecord[]): Promise<SyncInspection> {
    const unitIds = [...new Set(records.map((record) => record.unitKerja?.id ?? record.unitKerjaId))];
    const units = await this.prisma.unitKerja.findMany({ where: { menaraUnitKerjaId: { in: unitIds }, deletedAt: null }, select: { menaraUnitKerjaId: true } });
    const mapped = new Set(units.map((unit) => unit.menaraUnitKerjaId));
    const unmatchedUnits = [...new Map(records.filter((record) => !mapped.has(record.unitKerja?.id ?? record.unitKerjaId)).map((record) => {
      const descriptor = record.unitKerja ?? { id: record.unitKerjaId, code: '', kodeBps: null, name: '' };
      return [descriptor.id, descriptor] as const;
    })).values()];
    const identities = await this.prisma.pegawai.findMany({ where: { OR: [{ menaraPegawaiId: { in: records.map((r) => r.id) } }, { nip: { in: records.map((r) => r.nip) } }] }, select: { id: true, userId: true, menaraPegawaiId: true, nip: true } });
    const identityConflicts = records.filter((record) => {
      const bySource = identities.find((item) => item.menaraPegawaiId === record.id);
      const byNip = identities.find((item) => item.nip === record.nip);
      return Boolean((bySource && byNip && bySource.id !== byNip.id) || (!bySource && byNip?.menaraPegawaiId && byNip.menaraPegawaiId !== record.id));
    }).map((record) => ({ menaraPegawaiId: record.id, nip: record.nip }));
    const [profilesByEmail, usersByEmail] = await Promise.all([
      this.prisma.pegawai.findMany({ where: { email: { in: records.map((record) => record.email) } }, select: { id: true, userId: true, email: true, menaraPegawaiId: true, nip: true } }),
      this.prisma.user.findMany({ where: { email: { in: records.map((record) => record.email) } }, select: { id: true, email: true } }),
    ]);
    const emailConflicts = records.filter((record) => {
      const target = identities.find((item) => item.menaraPegawaiId === record.id) ?? identities.find((item) => item.nip === record.nip);
      const profile = profilesByEmail.find((item) => item.email === record.email && item.id !== target?.id);
      const user = usersByEmail.find((item) => item.email === record.email && item.id !== target?.userId);
      return Boolean(profile || user);
    }).map((record) => record.email);
    return { unmatchedUnits, identityConflicts, emailConflicts: [...new Set(emailConflicts)] };
  }

  async applySnapshotPage(token: string, records: MenaraPegawaiRecord[]): Promise<SyncCounters> {
    const passwords = await this.preparePasswords(records);
    return this.prisma.$transaction(async (tx) => {
      await this.assertLease(tx, token);
      const result = await this.applyRecords(tx, records.map((record) => ({ record, tombstone: record.deleted })), passwords);
      await this.assertLease(tx, token); return result;
    }, { timeout: 45_000 });
  }

  async applyIncrementalPage(token: string, changes: Array<{ cursor: string; action?: string; pegawai?: MenaraPegawaiRecord }>, nextCursor: string, options: { publishCursor?: boolean } = {}): Promise<SyncCounters> {
    const passwords = await this.preparePasswords(changes.flatMap((change) => change.pegawai && !change.pegawai.deleted ? [change.pegawai] : []));
    return this.prisma.$transaction(async (tx) => {
      await this.assertLease(tx, token);
      const items = changes.map((change) => {
        if (!change.pegawai) throw new MenaraIdentityConflictError('Event Menara tidak memuat pegawai');
        if ((change.action === 'DELETE') !== change.pegawai.deleted) throw new MenaraIdentityConflictError('Action dan tombstone Menara tidak konsisten');
        return { record: change.pegawai, tombstone: change.pegawai.deleted };
      });
      const result = await this.applyRecords(tx, items, passwords);
      if (options.publishCursor !== false) await this.advanceCursor(tx, token, nextCursor);
      else await this.assertLease(tx, token);
      return result;
    }, { timeout: 45_000 });
  }

  async reconcileSnapshot(token: string, seenIds: string[]): Promise<number> {
    // `notIn: []` cocok dengan semua baris: snapshot kosong berarti Menara bermasalah, bukan semua pegawai keluar.
    if (seenIds.length === 0) throw new MenaraEmptySnapshotError('Snapshot Menara kosong; rekonsiliasi dibatalkan');
    return this.prisma.$transaction(async (tx) => {
      await this.assertLease(tx, token);
      const result = await tx.pegawai.updateMany({ where: { menaraPegawaiId: { not: null, notIn: seenIds }, deletedAt: null, status: { not: 'NON_AKTIF' } }, data: { status: 'NON_AKTIF' } });
      // Konflik pegawai yang hilang dari Menara baru boleh dibuang bila tak ada lagi yang bisa masuk dengan NIP itu.
      const seen = new Set(seenIds);
      const masihAktif = new Set((await tx.pegawai.findMany({ where: { menaraPegawaiId: null, status: { in: [...LOGIN_ELIGIBLE_EMPLOYEE_STATUSES] } }, select: { nip: true } })).map((item) => item.nip));
      await this.replaceConflicts(tx, (open) => open.filter((item) => seen.has(item.menaraPegawaiId) || masihAktif.has(item.nip)));
      await this.assertLease(tx, token); return result.count;
    });
  }

  /** Satu pegawai bermasalah tidak menahan yang lain: dicatat sebagai konflik, lalu lanjut. */
  private async applyRecords(tx: Prisma.TransactionClient, items: Array<{ record: MenaraPegawaiRecord; tombstone: boolean }>, passwords: Map<string, string>): Promise<SyncCounters> {
    const result = counters();
    const conflicts = new Map<string, MenaraSyncConflict>();
    for (const { record, tombstone } of items) {
      conflicts.delete(record.id);
      try {
        this.increment(result, await this.applyRecord(tx, record, tombstone, passwords.get(record.id)));
      } catch (error) {
        if (!isRecordConflict(error)) throw error;
        conflicts.set(record.id, { menaraPegawaiId: record.id, nip: record.nip, code: error.code });
        // Unit, email, atau NIP BPS yang bermasalah tidak boleh menunda pencabutan akses.
        if (!(error instanceof MenaraIdentityConflictError) && !LOGIN_ELIGIBLE_EMPLOYEE_STATUSES.some((status) => status === record.status)) {
          const revoked = await tx.pegawai.updateMany({
            where: {
              OR: [{ menaraPegawaiId: record.id }, { menaraPegawaiId: null, nip: record.nip }],
              status: { in: [...LOGIN_ELIGIBLE_EMPLOYEE_STATUSES] },
            },
            data: { status: record.status },
          });
          result.deactivated += revoked.count;
        }
      }
    }
    result.conflicts = conflicts.size;
    const reviewed = new Set(items.map(({ record }) => record.id));
    if (reviewed.size > 0) await this.replaceConflicts(tx, (open) => [...open.filter((item) => !reviewed.has(item.menaraPegawaiId)), ...conflicts.values()]);
    return result;
  }

  /** Baris state terkunci oleh assertLease, jadi baca-ubah-tulis ini aman. */
  private async replaceConflicts(tx: Prisma.TransactionClient, replace: (open: MenaraSyncConflict[]) => MenaraSyncConflict[]) {
    const state = await tx.menaraSyncState.findUniqueOrThrow({ where: { id: 'menara' }, select: { conflicts: true } });
    await tx.menaraSyncState.update({ where: { id: 'menara' }, data: { conflicts: replace(state.conflicts as MenaraSyncConflict[]) } });
  }

  private async applyRecord(tx: Prisma.TransactionClient, record: MenaraPegawaiRecord, tombstone: boolean, preparedPassword?: string): Promise<Array<keyof SyncCounters>> {
    const bySource = await tx.pegawai.findUnique({ where: { menaraPegawaiId: record.id } });
    const byNip = await tx.pegawai.findUnique({ where: { nip: record.nip } });
    if (bySource && byNip && bySource.id !== byNip.id) throw new MenaraIdentityConflictError('ID Menara dan NIP menunjuk pegawai berbeda');
    if (tombstone) {
      const legacy = bySource ?? byNip;
      if (!legacy) return ['unknownTombstones'];
      if (legacy.menaraPegawaiId && legacy.menaraPegawaiId !== record.id) throw new MenaraIdentityConflictError('NIP tombstone terikat ke ID Menara lain');
      if (legacy.status === 'NON_AKTIF' && legacy.deletedAt === null && legacy.menaraPegawaiId === record.id && legacy.menaraUpdatedAt?.getTime() === new Date(record.updatedAt).getTime()) return ['unchanged'];
      await tx.pegawai.update({ where: { id: legacy.id }, data: { menaraPegawaiId: record.id, status: 'NON_AKTIF', deletedAt: null, menaraUpdatedAt: new Date(record.updatedAt) } }); return bySource ? ['deactivated'] : ['adopted', 'deactivated'];
    }
    const unit = await tx.unitKerja.findUnique({ where: { menaraUnitKerjaId: record.unitKerja?.id ?? record.unitKerjaId } });
    if (!unit || unit.deletedAt) throw new MenaraUnitMappingError('Unit Menara belum dipetakan');
    const target = bySource ?? byNip;
    const data = this.profileData(record, unit.id);
    if (target) {
      if (!bySource && target.menaraPegawaiId) throw new MenaraIdentityConflictError('NIP sudah terikat ke ID Menara lain');
      await this.assertUniqueFieldsFree(tx, record, target);
      if (bySource && this.profileIsCurrent(target, data, record)) return ['unchanged'];
      await tx.pegawai.update({ where: { id: target.id }, data: { ...data, menaraPegawaiId: record.id } });
      return [bySource ? 'updated' : 'adopted'];
    }
    await this.assertUniqueFieldsFree(tx, record);
    if (!preparedPassword) throw new Error('PASSWORD_NOT_PREPARED');
    const user = await tx.user.create({ data: { email: record.email, password: preparedPassword, name: record.namaLengkap, isActive: true } });
    await tx.pegawai.create({ data: { ...data, userId: user.id, menaraPegawaiId: record.id } }); return ['created'];
  }

  /** Tabrakan unik harus ketahuan sebelum menulis: error dari PostgreSQL membatalkan seluruh halaman. */
  private async assertUniqueFieldsFree(tx: Prisma.TransactionClient, record: MenaraPegawaiRecord, target?: { id: string; userId: string | null }) {
    const lain = target ? { id: { not: target.id } } : {};
    const [login, email, nipBps] = await Promise.all([
      tx.user.findUnique({ where: { email: record.email } }),
      tx.pegawai.findFirst({ where: { email: record.email, ...lain } }),
      typeof record.nipBps === 'string' ? tx.pegawai.findFirst({ where: { nipBps: record.nipBps, ...lain } }) : null,
    ]);
    if ((login && login.id !== target?.userId) || email) throw new MenaraEmailConflictError('Email Menara sudah digunakan');
    if (nipBps) throw new MenaraNipBpsConflictError('NIP BPS Menara sudah digunakan');
  }

  private profileData(record: MenaraPegawaiRecord, unitKerjaId: string) {
    return {
      unitKerjaId, nip: record.nip, nipBps: record.nipBps, namaLengkap: record.namaLengkap, email: record.email,
      jabatan: record.jabatan, jenisJabatan: record.jenisJabatan, golongan: record.golongan, eselon: record.eselon,
      tanggalMasuk: new Date(record.tanggalMasuk), status: record.status, menaraUpdatedAt: new Date(record.updatedAt), deletedAt: null,
      ...('nomorHp' in record ? { nomorHp: record.nomorHp } : {}), ...('foto' in record ? { foto: record.foto } : {}),
    };
  }

  private async assertLease(tx: Prisma.TransactionClient, token: string) {
    const lease = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "menara_sync_state" WHERE "id" = 'menara' AND "status" = 'RUNNING' AND "lease_token" = ${token} AND "lease_expires_at" > NOW()
      FOR UPDATE
    `;
    if (!lease[0]) throw new MenaraLeaseConflictError();
  }
  private profileIsCurrent(current: Record<string, unknown>, desired: ReturnType<PrismaMenaraSyncRepository['profileData']>, record: MenaraPegawaiRecord) {
    const scalarKeys = ['unitKerjaId', 'nip', 'nipBps', 'namaLengkap', 'email', 'jabatan', 'jenisJabatan', 'golongan', 'eselon', 'status'] as const;
    if (scalarKeys.some((key) => desired[key] !== undefined && current[key] !== desired[key])) return false;
    if (new Date(current.tanggalMasuk as string | Date).getTime() !== desired.tanggalMasuk.getTime()) return false;
    if ('nomorHp' in record && current.nomorHp !== record.nomorHp) return false;
    if ('foto' in record && current.foto !== record.foto) return false;
    if (new Date(current.menaraUpdatedAt as string | Date).getTime() !== desired.menaraUpdatedAt.getTime()) return false;
    return true;
  }
  private increment(value: SyncCounters, keys: Array<keyof SyncCounters>) { for (const key of keys) value[key] += 1; }

  private async preparePasswords(records: MenaraPegawaiRecord[]) {
    return new Map(await Promise.all(records.map(async (record) => [record.id, await passwordHasher.hash(randomBytes(32).toString('base64url'))] as const)));
  }

  private async advanceCursor(tx: Prisma.TransactionClient, token: string, nextCursor: string) {
    const count = await tx.$executeRaw`
      UPDATE "menara_sync_state" SET "cursor" = ${nextCursor}::bigint, "updated_at" = NOW()
      WHERE "id" = 'menara' AND "status" = 'RUNNING' AND "lease_token" = ${token} AND "lease_expires_at" > NOW()
    `;
    if (count !== 1) throw new MenaraLeaseConflictError();
  }
}
