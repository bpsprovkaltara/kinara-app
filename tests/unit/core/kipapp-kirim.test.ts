import { createHash } from 'node:crypto';
import { describe, expect, it } from 'bun:test';
import {
  computeKipappSegmentPayloadHash,
  deriveKipappDeliveryStatus,
  evaluateKipappKirimEligibility,
  planKipappSegments,
  resolveAktivitasDateRange,
  resolveApprovedEvidence,
  splitRangeByCalendarQuarter,
} from '@/core/services/kipapp-kirim';

const sha256Hex = (value: string) => createHash('sha256').update(value).digest('hex');

describe('kipapp-kirim domain rules', () => {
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
    it('tidak memecah rentang dalam satu triwulan yang sama', () => {
      expect(splitRangeByCalendarQuarter('2026-02-01', '2026-02-15')).toEqual([
        { segmentStart: '2026-02-01', segmentEnd: '2026-02-15' },
      ]);
    });

    it('memecah rentang lintas Q1 ke Q2 di batas 31 Maret', () => {
      expect(splitRangeByCalendarQuarter('2026-03-25', '2026-04-05')).toEqual([
        { segmentStart: '2026-03-25', segmentEnd: '2026-03-31' },
        { segmentStart: '2026-04-01', segmentEnd: '2026-04-05' },
      ]);
    });

    it('memecah rentang lintas Q2, Q3, dan Q4 di batas 30 Juni dan 30 September', () => {
      expect(splitRangeByCalendarQuarter('2026-06-28', '2026-10-03')).toEqual([
        { segmentStart: '2026-06-28', segmentEnd: '2026-06-30' },
        { segmentStart: '2026-07-01', segmentEnd: '2026-09-30' },
        { segmentStart: '2026-10-01', segmentEnd: '2026-10-03' },
      ]);
    });

    it('memecah rentang lintas tahun di batas 31 Desember', () => {
      expect(splitRangeByCalendarQuarter('2026-12-28', '2027-01-04')).toEqual([
        { segmentStart: '2026-12-28', segmentEnd: '2026-12-31' },
        { segmentStart: '2027-01-01', segmentEnd: '2027-01-04' },
      ]);
    });
  });

  describe('resolveApprovedEvidence', () => {
    const opts = { aktivitasId: 'akt-1', appBaseUrl: 'https://kinara.bps.go.id/' };

    it('mengutamakan URL eksternal dari lampiran APPROVED aktif dan mengabaikan PENDING/REJECTED/terhapus', () => {
      const result = resolveApprovedEvidence(
        [
          { status: 'PENDING', url: 'https://pending.example.com/doc', filePath: null, deletedAt: null },
          { status: 'REJECTED', url: 'https://rejected.example.com/doc', filePath: null, deletedAt: null },
          { status: 'APPROVED', url: 'https://deleted.example.com/doc', filePath: null, deletedAt: new Date() },
          { status: 'APPROVED', url: null, filePath: 'peg-1/laporan.pdf', deletedAt: null },
          { status: 'APPROVED', url: 'https://drive.google.com/file/d/abc', filePath: null, deletedAt: null },
        ],
        opts,
      );

      expect(result).toEqual({
        url: 'https://drive.google.com/file/d/abc',
        hasLocalOnlyEvidence: false,
        source: 'external',
      });
    });

    it('fallback ke URL berkas Kinara dengan penanda hasLocalOnlyEvidence=true bila hanya ada berkas lokal APPROVED', () => {
      const result = resolveApprovedEvidence(
        [{ status: 'APPROVED', url: null, filePath: 'peg-1/bukti.pdf', deletedAt: null }],
        opts,
      );

      expect(result).toEqual({
        url: 'https://kinara.bps.go.id/api/v1/uploads/peg-1/bukti.pdf',
        hasLocalOnlyEvidence: true,
        source: 'local_file',
      });
    });

    it('fallback ke URL halaman aktivitas Kinara bila lampiran APPROVED tidak punya url maupun filePath', () => {
      const result = resolveApprovedEvidence(
        [{ status: 'APPROVED', url: null, filePath: null, deletedAt: null }],
        opts,
      );

      expect(result).toEqual({
        url: 'https://kinara.bps.go.id/task?aktivitasId=akt-1',
        hasLocalOnlyEvidence: true,
        source: 'activity_page',
      });
    });

    it('mengembalikan url null tanpa peringatan bila belum ada lampiran APPROVED', () => {
      const result = resolveApprovedEvidence(
        [{ status: 'PENDING', url: 'https://drive.google.com/x', filePath: null, deletedAt: null }],
        opts,
      );

      expect(result).toEqual({
        url: null,
        hasLocalOnlyEvidence: false,
        source: 'none',
      });
    });
  });

  describe('payloadHash, status derivation, dan segment planning', () => {
    const seg1 = { segmentStart: '2026-03-25', segmentEnd: '2026-03-31' };
    const seg2 = { segmentStart: '2026-04-01', segmentEnd: '2026-04-05' };

    const hash1 = computeKipappSegmentPayloadHash(
      {
        title: 'Survei Susenas',
        description: 'Pengolahan data',
        segmentStart: seg1.segmentStart,
        segmentEnd: seg1.segmentEnd,
        kipappRkId: 'rk-99',
        buktiDukungUrl: 'https://drive.google.com/file/d/1',
      },
      sha256Hex,
    );
    const hash2 = computeKipappSegmentPayloadHash(
      {
        title: 'Survei Susenas',
        description: 'Pengolahan data',
        segmentStart: seg2.segmentStart,
        segmentEnd: seg2.segmentEnd,
        kipappRkId: 'rk-99',
        buktiDukungUrl: 'https://drive.google.com/file/d/1',
      },
      sha256Hex,
    );

    it('payloadHash deterministik dan berubah saat konten berubah', () => {
      const sameHash = computeKipappSegmentPayloadHash(
        {
          title: 'Survei Susenas',
          description: 'Pengolahan data',
          segmentStart: seg1.segmentStart,
          segmentEnd: seg1.segmentEnd,
          kipappRkId: 'rk-99',
          buktiDukungUrl: 'https://drive.google.com/file/d/1',
        },
        sha256Hex,
      );
      const changedHash = computeKipappSegmentPayloadHash(
        {
          title: 'Survei Susenas (Revisi)',
          description: 'Pengolahan data',
          segmentStart: seg1.segmentStart,
          segmentEnd: seg1.segmentEnd,
          kipappRkId: 'rk-99',
          buktiDukungUrl: 'https://drive.google.com/file/d/1',
        },
        sha256Hex,
      );

      expect(hash1).toBe(sameHash);
      expect(hash1).not.toBe(changedHash);
    });

    it('belum ada resi terkirim → belum_dikirim dan semua segmen create', () => {
      const expected = [
        { ...seg1, payloadHash: hash1 },
        { ...seg2, payloadHash: hash2 },
      ];
      expect(deriveKipappDeliveryStatus(expected, [])).toBe('belum_dikirim');
      expect(planKipappSegments(expected, [])).toEqual([
        { ...seg1, payloadHash: hash1, action: 'create', externalId: null },
        { ...seg2, payloadHash: hash2, action: 'create', externalId: null },
      ]);
    });

    it('gagal parsial segmen 2 → perlu_kirim_ulang, segmen 1 skip dan segmen 2 create', () => {
      const expected = [
        { ...seg1, payloadHash: hash1 },
        { ...seg2, payloadHash: hash2 },
      ];
      const receipts = [
        {
          ...seg1,
          externalId: 'keg-101',
          payloadHash: hash1,
          sentAt: new Date('2026-04-06T01:00:00Z'),
          lastError: null,
        },
        {
          ...seg2,
          externalId: null,
          payloadHash: hash2,
          sentAt: null,
          lastError: 'Timeout KIPAPP',
        },
      ];

      expect(deriveKipappDeliveryStatus(expected, receipts)).toBe('perlu_kirim_ulang');
      expect(planKipappSegments(expected, receipts)).toEqual([
        { ...seg1, payloadHash: hash1, action: 'skip', externalId: 'keg-101' },
        { ...seg2, payloadHash: hash2, action: 'create', externalId: null },
      ]);
    });

    it('semua segmen terkirim dengan hash cocok → terkirim dan semua skip', () => {
      const expected = [
        { ...seg1, payloadHash: hash1 },
        { ...seg2, payloadHash: hash2 },
      ];
      const receipts = [
        { ...seg1, externalId: 'keg-101', payloadHash: hash1, sentAt: new Date(), lastError: null },
        { ...seg2, externalId: 'keg-102', payloadHash: hash2, sentAt: new Date(), lastError: null },
      ];

      expect(deriveKipappDeliveryStatus(expected, receipts)).toBe('terkirim');
      expect(planKipappSegments(expected, receipts).every((s) => s.action === 'skip')).toBe(true);
    });

    it('konten berubah setelah terkirim → perlu_kirim_ulang dan action update mempertahankan externalId', () => {
      const updatedHash1 = computeKipappSegmentPayloadHash(
        {
          title: 'Survei Susenas Final',
          description: 'Pengolahan data',
          segmentStart: seg1.segmentStart,
          segmentEnd: seg1.segmentEnd,
          kipappRkId: 'rk-99',
          buktiDukungUrl: 'https://drive.google.com/file/d/1',
        },
        sha256Hex,
      );
      const expected = [{ ...seg1, payloadHash: updatedHash1 }];
      const receipts = [
        { ...seg1, externalId: 'keg-101', payloadHash: hash1, sentAt: new Date(), lastError: null },
      ];

      expect(deriveKipappDeliveryStatus(expected, receipts)).toBe('perlu_kirim_ulang');
      expect(planKipappSegments(expected, receipts)).toEqual([
        { ...seg1, payloadHash: updatedHash1, action: 'update', externalId: 'keg-101' },
      ]);
    });
  });

  describe('evaluateKipappKirimEligibility', () => {
    const baseAktivitas = {
      id: 'akt-1',
      status: 'DONE',
      deletedAt: null,
      pegawaiId: null,
      startDate: new Date('2026-03-01T00:00:00Z'),
      dueDate: new Date('2026-03-10T00:00:00Z'),
      completedAt: null,
      rkAnggota: {
        deletedAt: null,
        anggota: [{ pegawaiId: 'peg-1', kipappRkId: 'rk-kipapp-1', deletedAt: null }],
      },
    };

    it('layak untuk aktivitas DONE milik sendiri yang tertaut RK aktif ber-kipappRkId dengan tanggal valid', () => {
      const res = evaluateKipappKirimEligibility(baseAktivitas, 'peg-1');
      expect(res).toEqual({
        eligible: true,
        kipappRkId: 'rk-kipapp-1',
        dateRange: { start: '2026-03-01', end: '2026-03-10' },
        reason: null,
      });
    });

    it('tidak layak jika status bukan DONE, bukan milik sendiri, RK tanpa kipappRkId, atau tanpa tanggal', () => {
      expect(evaluateKipappKirimEligibility({ ...baseAktivitas, status: 'IN_PROGRESS' }, 'peg-1').eligible).toBe(false);
      expect(evaluateKipappKirimEligibility(baseAktivitas, 'peg-other').eligible).toBe(false);
      expect(
        evaluateKipappKirimEligibility(
          {
            ...baseAktivitas,
            rkAnggota: { deletedAt: null, anggota: [{ pegawaiId: 'peg-1', kipappRkId: null, deletedAt: null }] },
          },
          'peg-1',
        ).eligible,
      ).toBe(false);
      expect(
        evaluateKipappKirimEligibility(
          { ...baseAktivitas, startDate: null, dueDate: null, completedAt: null },
          'peg-1',
        ).eligible,
      ).toBe(false);
    });
  });
});
