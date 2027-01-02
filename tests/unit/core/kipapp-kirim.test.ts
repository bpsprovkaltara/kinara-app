import { createHash } from 'node:crypto';
import { describe, expect, it } from 'bun:test';
import {
  computeKipappSegmentPayloadHash,
  deriveKipappDeliveryStatus,
  evaluateKesiapanKirim,
  isOwnedByPegawaiForKipapp,
  planKipappSegment,
  resolveAktivitasDateRange,
  resolveEvidence,
  splitRangeByCalendarQuarter,
  toTriwulan,
  triwulanCatatan,
} from '@/core/services/kipapp-kirim';

const sha256Hex = (value: string) => createHash('sha256').update(value).digest('hex');

describe('kipapp-kirim domain rules', () => {
  it('hanya menawarkan RK untuk satu triwulan kalender', () => {
    expect(triwulanCatatan()).toBeNull();
    expect(triwulanCatatan('2026-04-01')).toEqual({ tahun: 2026, triwulan: 2 });
    expect(triwulanCatatan('2026-06-30', '2026-04-01')).toEqual({ tahun: 2026, triwulan: 2 });
    expect(triwulanCatatan('2026-04-01', '2026-03-31')).toBeNull();
    expect(triwulanCatatan('2027-01-01', '2026-01-01')).toBeNull();
  });

  describe('resolveAktivitasDateRange', () => {
    it('menggunakan [startDate, dueDate] saat keduanya terisi dan valid', () => {
      expect(
        resolveAktivitasDateRange({
          startDate: new Date('2026-03-25T00:00:00.000Z'),
          dueDate: new Date('2026-04-05T00:00:00.000Z'),
          completedAt: new Date('2026-04-06T10:00:00.000Z'),
        }),
      ).toEqual({ start: '2026-03-25', end: '2026-04-05' });
    });

    it('fallback 1 hari dari dueDate saat startDate kosong', () => {
      expect(
        resolveAktivitasDateRange({
          startDate: null,
          dueDate: new Date('2026-05-14T00:00:00.000Z'),
          completedAt: new Date('2026-05-20T08:00:00.000Z'),
        }),
      ).toEqual({ start: '2026-05-14', end: '2026-05-14' });
    });

    it('fallback 1 hari dari completedAt saat startDate dan dueDate kosong', () => {
      expect(
        resolveAktivitasDateRange({
          startDate: null,
          dueDate: null,
          completedAt: new Date('2026-08-19T14:30:00.000Z'),
        }),
      ).toEqual({ start: '2026-08-19', end: '2026-08-19' });
    });

    it('mengembalikan null bila semua tanggal kosong atau startDate > dueDate', () => {
      expect(resolveAktivitasDateRange({ startDate: null, dueDate: null, completedAt: null })).toBeNull();
      expect(
        resolveAktivitasDateRange({
          startDate: '2026-05-10',
          dueDate: '2026-05-01',
          completedAt: null,
        }),
      ).toBeNull();
    });
  });

  describe('splitRangeByCalendarQuarter', () => {
    it.each([
      ['2026-01-05', '2026-03-31', ['2026-1 2026-01-05..2026-03-31']],
      ['2026-03-25', '2026-04-05', ['2026-1 2026-03-25..2026-03-31', '2026-2 2026-04-01..2026-04-05']],
      ['2026-12-30', '2027-01-02', ['2026-4 2026-12-30..2026-12-31', '2027-1 2027-01-01..2027-01-02']],
      [
        '2026-06-30',
        '2026-10-01',
        ['2026-2 2026-06-30..2026-06-30', '2026-3 2026-07-01..2026-09-30', '2026-4 2026-10-01..2026-10-01'],
      ],
      ['2026-05-10', '2026-05-01', []],
      ['10/05/2026', '2026-05-11', []],
    ])('%s s.d. %s', (start, end, expected) => {
      expect(
        splitRangeByCalendarQuarter(start, end).map(
          (s) => `${s.tahun}-${s.triwulan} ${s.segmentStart}..${s.segmentEnd}`,
        ),
      ).toEqual(expected);
    });

    it('toTriwulan mengikuti bulan kalender', () => {
      expect(toTriwulan('2026-09-30')).toEqual({ tahun: 2026, triwulan: 3 });
      expect(toTriwulan('2026-10-01')).toEqual({ tahun: 2026, triwulan: 4 });
    });
  });

  describe('resolveEvidence', () => {
    const options = { appBaseUrl: 'https://kinara.test/' };
    const link = (status: string, url: string, extra = {}) => ({ status, url, filePath: null, ...extra });
    const file = (status: string, filePath: string) => ({ status, url: null, filePath });

    it('urutannya: tautan disetujui, tautan belum diperiksa, lalu berkas Kinara', () => {
      const approved = link('APPROVED', 'https://drive.test/ok');
      const pending = link('PENDING', 'https://drive.test/baru');
      const local = file('APPROVED', '2026/bukti.pdf');
      expect(resolveEvidence([local, pending, approved], options)).toEqual({
        url: 'https://drive.test/ok', hasLocalOnlyEvidence: false, hasUncheckedEvidence: false,
      });
      expect(resolveEvidence([local, pending], options)).toEqual({
        url: 'https://drive.test/baru', hasLocalOnlyEvidence: false, hasUncheckedEvidence: true,
      });
      expect(resolveEvidence([local], options)).toEqual({
        url: 'https://kinara.test/api/v1/uploads/2026/bukti.pdf', hasLocalOnlyEvidence: true, hasUncheckedEvidence: false,
      });
      expect(resolveEvidence([file('PENDING', '/api/v1/uploads/a.pdf')], options)).toEqual({
        url: 'https://kinara.test/api/v1/uploads/a.pdf', hasLocalOnlyEvidence: true, hasUncheckedEvidence: true,
      });
    });

    it('bukti yang ditolak, terhapus, atau bukan tautan web tidak pernah dipakai', () => {
      expect(
        resolveEvidence(
          [
            link('REJECTED', 'https://drive.test/tolak'),
            link('APPROVED', 'https://drive.test/hapus', { deletedAt: new Date() }),
            link('APPROVED', 'javascript:alert(1)'),
          ],
          options,
        ),
      ).toEqual({ url: null, hasLocalOnlyEvidence: false, hasUncheckedEvidence: false });
    });
  });

  it('payloadHash berubah untuk setiap isi yang dikirim', () => {
    const base = {
      title: 'Rapat', segmentStart: '2026-10-01', segmentEnd: '2026-10-02', kipappRkId: '21',
      buktiDukungUrl: null, capaian: 'Rapat', progres: 100, masukCapaianSkp: false,
    };
    const hash = (extra: Partial<Parameters<typeof computeKipappSegmentPayloadHash>[0]> = {}) =>
      computeKipappSegmentPayloadHash({ ...base, ...extra }, sha256Hex);
    const changed = [
      hash(), hash({ title: 'Lain' }), hash({ segmentStart: '2026-10-02' }), hash({ segmentEnd: '2026-10-03' }),
      hash({ kipappRkId: '22' }), hash({ buktiDukungUrl: 'https://x.test' }), hash({ capaian: 'Notula' }),
      hash({ progres: 50 }), hash({ masukCapaianSkp: true }),
    ];
    expect(new Set(changed).size).toBe(changed.length);
    expect(hash({ title: ' Rapat ' })).toBe(hash());
  });

  describe('rencana dan status per triwulan', () => {
    const receipt = (triwulan: number, extra = {}) => ({
      tahun: 2026, triwulan, externalId: `keg-${triwulan}`, payloadHash: 'h', sentAt: new Date(),
      perluDicek: false, dikirimDinilai: false, ...extra,
    });
    const q = (triwulan: number, payloadHash: string | null = 'h') => ({ tahun: 2026, triwulan, payloadHash });

    it.each([
      ['tanpa resi', undefined, 'create'],
      ['gagal kirim pertama', receipt(1, { externalId: null, sentAt: null }), 'create'],
      ['sama', receipt(1), 'skip'],
      ['isi berubah', receipt(1, { payloadHash: 'lama' }), 'update'],
      ['belum pasti', receipt(1, { externalId: null, perluDicek: true }), 'check'],
      ['sudah dikirim untuk dinilai', receipt(1, { payloadHash: 'lama', dikirimDinilai: true }), 'skip'],
    ] as const)('aksi untuk resi %s', (_label, row, action) => {
      expect(planKipappSegment('h', row)).toBe(action);
    });

    it.each([
      ['belum_dikirim', [q(1)], []],
      ['belum_dikirim', [q(1)], [receipt(1, { externalId: null, sentAt: null })]],
      ['terkirim', [q(1), q(2)], [receipt(1), receipt(2)]],
      ['perlu_kirim_ulang', [q(1), q(2)], [receipt(1)]],
      ['perlu_kirim_ulang', [q(1, 'baru')], [receipt(1)]],
      ['perlu_kirim_ulang', [q(1, null)], [receipt(1)]],
      ['perlu_kirim_ulang', [q(2)], [receipt(1), receipt(2)]],
      ['terkirim', [q(2)], [receipt(1, { dikirimDinilai: true }), receipt(2)]],
      ['perlu_dicek', [q(1), q(2)], [receipt(1), receipt(2, { externalId: null, perluDicek: true })]],
    ] as const)('status %s', (status, expected, receipts) => {
      expect(deriveKipappDeliveryStatus(expected, receipts)).toBe(status);
    });
  });

  describe('kepemilikan dan kesiapan', () => {
    const note = { status: 'IN_PROGRESS', rkAnggotaId: null, pegawaiId: 'saya', dueDate: '2026-10-05' };
    const team = {
      status: 'IN_PROGRESS', rkAnggotaId: 'rk', pegawaiId: 'pencatat', dueDate: '2026-10-05',
      rkAnggota: { deletedAt: null, anggota: [{ pegawaiId: 'saya' }, { pegawaiId: 'keluar', deletedAt: new Date() }] },
    };

    it('catatan milik pencatatnya; aktivitas RK tim milik setiap anggota aktif, bukan pencatatnya', () => {
      expect(isOwnedByPegawaiForKipapp(note, 'saya')).toBe(true);
      expect(isOwnedByPegawaiForKipapp(note, 'lain')).toBe(false);
      expect(isOwnedByPegawaiForKipapp(team, 'saya')).toBe(true);
      expect(isOwnedByPegawaiForKipapp(team, 'pencatat')).toBe(false);
      expect(isOwnedByPegawaiForKipapp(team, 'keluar')).toBe(false);
    });

    it('siap bila ditandai pemilik atau DONE dari ketua, tanpa menunggu persetujuan usulan', () => {
      expect(evaluateKesiapanKirim(team, 'saya', true).ready).toBe(true);
      expect(evaluateKesiapanKirim({ ...team, status: 'DONE' }, 'saya', false).ready).toBe(true);
      expect(evaluateKesiapanKirim({ ...team, approvalStatus: 'DIUSULKAN' }, 'saya', true).ready).toBe(true);
    });

    it.each([
      ['belum ditandai', note, false, /siap kirim/],
      ['DONE otomatis dari sistem', { ...team, status: 'DONE', autoAssessedAt: new Date() }, false, /siap kirim/],
      ['usulan ditolak', { ...team, approvalStatus: 'DITOLAK' }, true, /ditolak/],
      ['tanpa tanggal', { ...note, dueDate: null }, true, /tanggal/],
      ['milik orang lain', { ...note, pegawaiId: 'lain' }, true, /pemilik/],
      ['terhapus', { ...note, deletedAt: new Date() }, true, /dihapus/],
      ['RK tim diarsipkan', { ...team, pegawaiId: 'saya', rkAnggota: { deletedAt: new Date(), anggota: [] } }, true, /diarsipkan/],
    ])('tidak siap: %s', (_label, aktivitas, siapKirim, reason) => {
      const result = evaluateKesiapanKirim(aktivitas, 'saya', siapKirim);
      expect(result.ready).toBe(false);
      expect(result.reason).toMatch(reason);
    });
  });
});
