/**
 * Unit test: AutoAssessSiklusAktivitas
 *
 * Mencakup dua bagian:
 *   A. computeAutoScore — fungsi murni, tiap cabang matriks scoring
 *   B. AutoAssessSiklusAktivitasUseCase.execute — logika loop + update per aktivitas
 */

import { describe, expect, it, vi } from 'bun:test';
import {
  computeAutoScore,
  AutoAssessSiklusAktivitasUseCase,
} from '@/core/use-cases/aktivitas/AutoAssessSiklusAktivitas';
import type { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';

// ─── Helpers tanggal ──────────────────────────────────────────────────────────

const NOW = new Date('2026-06-20T00:00:00Z');
const PAST = new Date('2026-06-01T00:00:00Z');   // sebelum NOW (overdue)
const FUTURE = new Date('2026-07-01T00:00:00Z'); // sesudah NOW (belum lewat)

// ─── A. computeAutoScore ──────────────────────────────────────────────────────

describe('computeAutoScore', () => {
  it('REVIEWED → NILAI_95_100 (ketua sudah lihat, lupa nilai)', () => {
    expect(computeAutoScore('REVIEWED', null, null, NOW)).toBe('NILAI_95_100');
  });

  it('REVIEW + submit tepat waktu (submittedForReviewAt ≤ dueDate) → NILAI_90_95', () => {
    const dueDate = new Date('2026-06-15T00:00:00Z');
    const submitted = new Date('2026-06-14T00:00:00Z'); // sebelum dueDate
    expect(computeAutoScore('REVIEW', dueDate, submitted, NOW)).toBe('NILAI_90_95');
  });

  it('REVIEW + submit tepat pada dueDate (= dueDate) → NILAI_90_95', () => {
    const dueDate = new Date('2026-06-15T00:00:00Z');
    const submitted = new Date('2026-06-15T00:00:00Z'); // sama persis
    expect(computeAutoScore('REVIEW', dueDate, submitted, NOW)).toBe('NILAI_90_95');
  });

  it('REVIEW + submit terlambat (submittedForReviewAt > dueDate) → NILAI_85_90', () => {
    const dueDate = new Date('2026-06-10T00:00:00Z');
    const submitted = new Date('2026-06-15T00:00:00Z'); // setelah dueDate
    expect(computeAutoScore('REVIEW', dueDate, submitted, NOW)).toBe('NILAI_85_90');
  });

  it('REVIEW + submittedForReviewAt null → NILAI_85_90 (waktu submit tidak tercatat)', () => {
    expect(computeAutoScore('REVIEW', FUTURE, null, NOW)).toBe('NILAI_85_90');
  });

  it('REVIEW + dueDate null → NILAI_85_90 (dueDate tidak diset)', () => {
    const submitted = new Date('2026-06-14T00:00:00Z');
    expect(computeAutoScore('REVIEW', null, submitted, NOW)).toBe('NILAI_85_90');
  });

  it('REVIEW + dueDate null + submittedForReviewAt null → NILAI_85_90', () => {
    expect(computeAutoScore('REVIEW', null, null, NOW)).toBe('NILAI_85_90');
  });

  it('TODO + dueDate < now (overdue) → NILAI_70_75 (tidak dimulai dan terlambat)', () => {
    expect(computeAutoScore('TODO', PAST, null, NOW)).toBe('NILAI_70_75');
  });

  it('TODO + dueDate ≥ now (belum lewat) → NILAI_75_80', () => {
    expect(computeAutoScore('TODO', FUTURE, null, NOW)).toBe('NILAI_75_80');
  });

  it('TODO + dueDate null → NILAI_75_80 (dueDate tidak diset, tidak dianggap overdue)', () => {
    expect(computeAutoScore('TODO', null, null, NOW)).toBe('NILAI_75_80');
  });

  it('REVISI → NILAI_75_80 (lampiran ditolak, belum direvisi)', () => {
    expect(computeAutoScore('REVISI', null, null, NOW)).toBe('NILAI_75_80');
  });

  it('IN_PROGRESS → NILAI_75_80 (masih dikerjakan saat siklus tutup)', () => {
    expect(computeAutoScore('IN_PROGRESS', null, null, NOW)).toBe('NILAI_75_80');
  });

  it('BLOCKED → NILAI_75_80 (terblokir saat siklus tutup)', () => {
    expect(computeAutoScore('BLOCKED', null, null, NOW)).toBe('NILAI_75_80');
  });
});

// ─── B. AutoAssessSiklusAktivitasUseCase ──────────────────────────────────────

/** Buat objek aktivitas minimal sesuai field yang dibaca use case. */
function makeAktivitas(overrides: {
  id: string;
  status: string;
  dueDate?: Date | null;
  submittedForReviewAt?: Date | null;
}) {
  return {
    id: overrides.id,
    status: overrides.status,
    statusTautan: 'TERTAUT',
    dueDate: overrides.dueDate ?? null,
    submittedForReviewAt: overrides.submittedForReviewAt ?? null,
  };
}

describe('AutoAssessSiklusAktivitasUseCase.execute', () => {
  it('happy path: semua aktivitas non-DONE di-update dengan payload benar', async () => {
    const closedAt = new Date('2026-06-20T12:00:00Z');

    // dua aktivitas dengan skor berbeda agar verifikasi matriks nyata
    const aktivitas = [
      makeAktivitas({ id: 'a-1', status: 'REVIEWED' }),           // → NILAI_95_100
      makeAktivitas({ id: 'a-2', status: 'TODO', dueDate: PAST }), // overdue → NILAI_70_75
    ];

    const updateMock = vi.fn(async () => ({ id: 'dummy' }));
    const repo = {
      findNonDoneInSiklus: vi.fn(async () => aktivitas),
      update: updateMock,
    } as unknown as IAktivitasRepository;

    const result = await new AutoAssessSiklusAktivitasUseCase(repo).execute('siklus-1', closedAt);

    // Dua aktivitas non-DONE harus dinilai
    expect(result.assessed).toBe(2);
    expect(result.total).toBe(2);
    expect(updateMock).toHaveBeenCalledTimes(2);

    // Verifikasi payload aktivitas pertama (REVIEWED → NILAI_95_100)
    expect(updateMock).toHaveBeenCalledWith('a-1', {
      status: 'DONE',
      completedAt: closedAt,
      rentangNilai: 'NILAI_95_100',
      dinilaiById: null,
      dinilaiAt: closedAt,
      autoAssessedAt: closedAt,
    });

    // Verifikasi payload aktivitas kedua (TODO + overdue → NILAI_70_75)
    expect(updateMock).toHaveBeenCalledWith('a-2', {
      status: 'DONE',
      completedAt: closedAt,
      rentangNilai: 'NILAI_70_75',
      dinilaiById: null,
      dinilaiAt: closedAt,
      autoAssessedAt: closedAt,
    });
  });

  it('aktivitas berstatus DONE di-skip (guard defensif)', async () => {
    const closedAt = new Date('2026-06-20T12:00:00Z');

    // findNonDoneInSiklus seharusnya hanya mengembalikan non-DONE,
    // tapi use case memiliki guard defensif untuk status DONE yang lolos
    const aktivitas = [
      makeAktivitas({ id: 'a-done', status: 'DONE' }),    // harus di-skip
      makeAktivitas({ id: 'a-todo', status: 'TODO' }),    // harus di-update
    ];

    const updateMock = vi.fn(async () => ({ id: 'dummy' }));
    const repo = {
      findNonDoneInSiklus: vi.fn(async () => aktivitas),
      update: updateMock,
    } as unknown as IAktivitasRepository;

    const result = await new AutoAssessSiklusAktivitasUseCase(repo).execute('siklus-1', closedAt);

    // total = 2 (panjang array); assessed = 1 (hanya yang non-DONE)
    expect(result.total).toBe(2);
    expect(result.assessed).toBe(1);
    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(updateMock).not.toHaveBeenCalledWith('a-done', expect.anything());
  });

  it('daftar aktivitas kosong → assessed=0 total=0, update tidak dipanggil', async () => {
    const closedAt = new Date('2026-06-20T12:00:00Z');
    const updateMock = vi.fn();
    const repo = {
      findNonDoneInSiklus: vi.fn(async () => []),
      update: updateMock,
    } as unknown as IAktivitasRepository;

    const result = await new AutoAssessSiklusAktivitasUseCase(repo).execute('siklus-1', closedAt);

    expect(result.assessed).toBe(0);
    expect(result.total).toBe(0);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('meneruskan siklusId ke findNonDoneInSiklus dengan benar', async () => {
    const findMock = vi.fn(async () => []);
    const repo = {
      findNonDoneInSiklus: findMock,
      update: vi.fn(),
    } as unknown as IAktivitasRepository;

    await new AutoAssessSiklusAktivitasUseCase(repo).execute('siklus-xyz', new Date());

    expect(findMock).toHaveBeenCalledWith('siklus-xyz');
  });

  it('REVIEW + submit tepat waktu → dinilai NILAI_90_95 di payload update', async () => {
    const closedAt = new Date('2026-06-20T12:00:00Z');
    const dueDate = new Date('2026-06-15T00:00:00Z');
    const submitted = new Date('2026-06-14T00:00:00Z');

    const aktivitas = [makeAktivitas({ id: 'a-review', status: 'REVIEW', dueDate, submittedForReviewAt: submitted })];
    const updateMock = vi.fn(async () => ({ id: 'dummy' }));
    const repo = {
      findNonDoneInSiklus: vi.fn(async () => aktivitas),
      update: updateMock,
    } as unknown as IAktivitasRepository;

    await new AutoAssessSiklusAktivitasUseCase(repo).execute('siklus-1', closedAt);

    expect(updateMock).toHaveBeenCalledWith('a-review', expect.objectContaining({
      rentangNilai: 'NILAI_90_95',
    }));
  });
});
