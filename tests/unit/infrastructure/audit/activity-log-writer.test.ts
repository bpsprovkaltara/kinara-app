/**
 * Unit test — ActivityLog writer (prototype ADR 0003).
 */
import { describe, it, expect, vi } from 'vitest';
import {
  writeActivityLog,
  serializeAuditValue,
} from '@/infrastructure/audit/activity-log-writer';

function makeTx() {
  return { activityLog: { create: vi.fn().mockResolvedValue({}) } };
}

describe('serializeAuditValue', () => {
  it('null/undefined → null', () => {
    expect(serializeAuditValue(null)).toBeNull();
    expect(serializeAuditValue(undefined)).toBeNull();
  });

  it('string apa adanya', () => {
    expect(serializeAuditValue('PPK')).toBe('PPK');
  });

  it('number/object → JSON', () => {
    expect(serializeAuditValue(42)).toBe('42');
    expect(serializeAuditValue({ a: 1 })).toBe('{"a":1}');
  });
});

describe('writeActivityLog', () => {
  it('memetakan entry ke kolom activity_logs (epoch detik, metadata default)', async () => {
    const tx = makeTx();
    await writeActivityLog(tx as any, {
      entityType: 'pegawai',
      entityId: 'pg-1',
      actorId: 'user-1',
      verb: 'pegawai.update',
      field: 'role',
      oldValue: 'PEGAWAI',
      newValue: 'ATASAN',
    });

    expect(tx.activityLog.create).toHaveBeenCalledTimes(1);
    const arg = tx.activityLog.create.mock.calls[0][0].data;
    expect(arg.entityType).toBe('pegawai');
    expect(arg.entityId).toBe('pg-1');
    expect(arg.actorId).toBe('user-1');
    expect(arg.verb).toBe('pegawai.update');
    expect(arg.field).toBe('role');
    expect(arg.oldValue).toBe('PEGAWAI');
    expect(arg.newValue).toBe('ATASAN');
    expect(arg.metadata).toEqual({});
    expect(typeof arg.epoch).toBe('number');
    expect(arg.epoch).toBeGreaterThan(1_700_000_000);
  });

  it('nilai non-string diserialisasi JSON', async () => {
    const tx = makeTx();
    await writeActivityLog(tx as any, {
      entityType: 'pegawai',
      entityId: 'pg-1',
      actorId: 'user-1',
      verb: 'pegawai.update',
      field: 'jumlahTarget',
      oldValue: 5,
      newValue: 10,
    });
    const arg = tx.activityLog.create.mock.calls[0][0].data;
    expect(arg.oldValue).toBe('5');
    expect(arg.newValue).toBe('10');
  });
});
