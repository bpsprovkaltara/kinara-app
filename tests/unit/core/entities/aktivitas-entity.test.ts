import { describe, expect, it } from 'bun:test';
import { Aktivitas, type AktivitasProps } from '@/core/entities/Aktivitas';

const now = new Date('2026-03-01');
const aktivitas = (o: Partial<AktivitasProps> = {}) =>
  new Aktivitas({ id: 'a', rkAnggotaId: 'rka', code: 'AKT-01', name: 'Aktivitas', status: 'IN_PROGRESS', sortOrder: 1, createdAt: now, updatedAt: now, ...o });

describe('Aktivitas', () => {
  it('validasi kode dan nama', () => {
    expect(() => aktivitas({ code: '' })).toThrow('Aktivitas code is required');
    expect(() => aktivitas({ name: ' ' })).toThrow('Aktivitas name is required');
  });

  it('usulan BOTTOM_UP baru aktif setelah disetujui; TOP_DOWN selalu aktif', () => {
    expect(aktivitas().isActiveTask()).toBe(true);
    expect(aktivitas({ origin: 'TOP_DOWN' }).isActiveTask()).toBe(true);
    expect(aktivitas({ origin: 'BOTTOM_UP', approvalStatus: 'USULAN' }).isActiveTask()).toBe(false);
    expect(aktivitas({ origin: 'BOTTOM_UP', approvalStatus: 'DISETUJUI' }).isActiveTask()).toBe(true);
  });

  it('submit review dari IN_PROGRESS/REVISI untuk tugas aktif; tandai direview hanya dari REVIEW', () => {
    expect(aktivitas({ status: 'IN_PROGRESS' }).canSubmitForReview()).toBe(true);
    expect(aktivitas({ status: 'REVISI' }).canSubmitForReview()).toBe(true);
    expect(aktivitas({ status: 'TODO' }).canSubmitForReview()).toBe(false);
    expect(aktivitas({ status: 'IN_PROGRESS', origin: 'BOTTOM_UP', approvalStatus: 'USULAN' }).canSubmitForReview()).toBe(false);
    expect(aktivitas({ status: 'REVIEW' }).canMarkReviewed()).toBe(true);
    expect(aktivitas({ status: 'REVIEWED' }).canMarkReviewed()).toBe(false);
  });

  it('getter memetakan props dan default carryOverCount 0', () => {
    const due = new Date('2026-03-31');
    const a = aktivitas({
      kegiatanId: 'k', siklusId: 's', origin: 'TOP_DOWN', approvalStatus: null, tipePeriode: 'PERIODIK', kategoriPekerjaanId: 'kp',
      description: 'd', output: 'DOKUMEN', jumlahTarget: 3, satuanTarget: 'DOKUMEN', buktiUrl: 'https://b', buktiFilePath: 'f',
      startDate: now, dueDate: due, completedAt: due, rentangNilai: 'NILAI_95_100', dinilaiById: 'kt', dinilaiAt: due,
      submittedForReviewAt: due, reviewedByKetuaAt: due, autoAssessedAt: due,
      rkAnggota: { id: 'rka', code: 'RKA-01', name: 'RKA', anggota: [] }, kegiatan: { id: 'k', code: 'KEG-01', name: 'Keg' } as never,
    });
    expect([a.id, a.rkAnggotaId, a.kegiatanId, a.siklusId, a.origin, a.approvalStatus, a.tipePeriode, a.kategoriPekerjaanId, a.code, a.name, a.description, a.status, a.output, a.jumlahTarget, a.satuanTarget, a.buktiUrl, a.buktiFilePath, a.rentangNilai, a.dinilaiById, a.sortOrder])
      .toEqual(['a', 'rka', 'k', 's', 'TOP_DOWN', null, 'PERIODIK', 'kp', 'AKT-01', 'Aktivitas', 'd', 'IN_PROGRESS', 'DOKUMEN', 3, 'DOKUMEN', 'https://b', 'f', 'NILAI_95_100', 'kt', 1]);
    expect([a.startDate, a.dueDate, a.completedAt, a.dinilaiAt, a.submittedForReviewAt, a.reviewedByKetuaAt, a.autoAssessedAt, a.createdAt, a.updatedAt])
      .toEqual([now, due, due, due, due, due, due, now, now]);
    expect(a.carryOverCount).toBe(0);
    expect(aktivitas({ carryOverCount: 2 }).carryOverCount).toBe(2);
    expect(a.rkAnggota?.code).toBe('RKA-01');
    expect(a.kegiatan).toMatchObject({ code: 'KEG-01' });
    expect(a.deletedAt).toBeUndefined();
  });

  it('update, soft delete, restore immutable', () => {
    const a = aktivitas();
    expect(a.update({ status: 'DONE' }).status).toBe('DONE');
    expect(a.status).toBe('IN_PROGRESS');
    const deleted = a.softDelete();
    expect(deleted.isDeleted).toBe(true);
    expect(() => deleted.softDelete()).toThrow('Aktivitas is already deleted');
    expect(deleted.restore().isDeleted).toBe(false);
    expect(() => a.restore()).toThrow('Aktivitas is not deleted');
    expect(a.toJSON()).toMatchObject({ id: 'a', code: 'AKT-01' });
  });
});
