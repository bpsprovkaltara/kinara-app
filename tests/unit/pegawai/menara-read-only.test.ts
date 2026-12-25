import { describe, expect, it } from 'bun:test';
import { menaraReadOnlyUpdatePegawaiSchema } from '@/shared/validations/pegawai.validation';
import { isMenaraReadOnly } from '@/shared/config/menara-feature';

describe('pegawai Menara read-only contract', () => {
  it('hanya menerima field lokal role dan atasanId', () => {
    expect(menaraReadOnlyUpdatePegawaiSchema.safeParse({ role: 'UMUM' }).success).toBe(true);
    expect(menaraReadOnlyUpdatePegawaiSchema.safeParse({ atasanId: null }).success).toBe(true);
    expect(menaraReadOnlyUpdatePegawaiSchema.safeParse({ role: 'KEPALA', atasanId: null }).success).toBe(true);
  });

  it('menolak payload kosong, field sumber, dan payload campuran', () => {
    expect(menaraReadOnlyUpdatePegawaiSchema.safeParse({}).success).toBe(false);
    expect(menaraReadOnlyUpdatePegawaiSchema.safeParse({ namaLengkap: 'Diubah lokal' }).success).toBe(false);
    expect(menaraReadOnlyUpdatePegawaiSchema.safeParse({ role: 'KEPALA', nip: '1'.repeat(18) }).success).toBe(false);
  });

  it('default false dan hanya literal true mengaktifkan flag', () => {
    expect(isMenaraReadOnly(undefined)).toBe(false);
    expect(isMenaraReadOnly('false')).toBe(false);
    expect(isMenaraReadOnly('TRUE')).toBe(false);
    expect(isMenaraReadOnly('true')).toBe(true);
  });
});
