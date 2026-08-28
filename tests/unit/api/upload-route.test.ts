/**
 * Unit tests: POST /api/v1/upload — kuota TOCTOU
 * Fokus: cek kuota dan insert row staged upload dijalankan dalam satu
 * `prisma.$transaction` pada tx client yang sama (check-and-claim atomik),
 * pesan 413 persis dipertahankan, dan kegagalan write file setelah transaksi
 * sukses membersihkan row yang barusan di-insert. Dependency eksternal
 * (auth, prisma, fs, deteksi mime) di-mock agar bebas DB/filesystem.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
vi.mock('@/infrastructure/uploads/upload-security', () => ({
  detectUploadType: vi.fn(() => ({ extension: 'pdf', mimeType: 'application/pdf' })),
  buildStoredUploadPath: vi.fn(() => 'staged/pegawai-1/a.pdf'),
  resolveContainedUploadPath: vi.fn((_dir: string, stored: string) => `/uploads/${stored}`),
}));
vi.mock('fs/promises', () => ({
  writeFile: vi.fn(),
  mkdir: vi.fn(),
  unlink: vi.fn(),
}));

import { POST } from '@/app/api/v1/upload/route';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { writeFile, mkdir, unlink } from 'fs/promises';

// Route handler hanya memanggil `req.formData()`; stub minimal cukup dan
// menghindari modifikasi mock `next/server` bersama.
function uploadRequest(): NextRequest {
  const file = new File(['hello world'], 'a.pdf', { type: 'application/pdf' });
  const formData = new FormData();
  formData.append('file', file);
  return { formData: async () => formData } as unknown as NextRequest;
}

const tx = {
  stagedUpload: { aggregate: vi.fn(), create: vi.fn() },
  $executeRawUnsafe: vi.fn().mockResolvedValue(undefined),
};

beforeEach(() => {
  vi.clearAllMocks();
  // Kuota kecil (100 byte) agar batas dapat diuji tanpa DB.
  process.env.UPLOAD_QUOTA_BYTES = '100';
  vi.mocked(auth).mockResolvedValue({ user: { pegawai: { id: 'pegawai-1' } } } as never);
  (prisma as never).$transaction = vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx));
  (prisma as never).stagedUpload = { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) };
  tx.stagedUpload.aggregate.mockResolvedValue({ _sum: { sizeBytes: 0n } });
  tx.stagedUpload.create.mockResolvedValue({});
  vi.mocked(writeFile).mockResolvedValue(undefined);
  vi.mocked(mkdir).mockResolvedValue(undefined);
  vi.mocked(unlink).mockResolvedValue(undefined);
});

afterEach(() => {
  delete process.env.UPLOAD_QUOTA_BYTES;
});

describe('POST /api/v1/upload — kuota TOCTOU', () => {
  it('cek kuota + insert row dijalankan dalam satu transaksi pada tx client', async () => {
    const res = await POST(uploadRequest());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    // Satu transaksi; cek kuota dan insert sama-sama memakai tx (bukan prisma).
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    // Advisory lock per-pegawai diakuisisi di dalam transaksi sebelum cek kuota
    // — menserialisasi cek+insert agar dua upload paralel tidak tembus TOCTOU.
    expect(tx.$executeRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining('pg_advisory_xact_lock'),
      'pegawai-1',
    );
    expect(tx.stagedUpload.aggregate).toHaveBeenCalledTimes(1);
    expect(tx.stagedUpload.create).toHaveBeenCalledTimes(1);
    // Tidak ada cleanup row karena write sukses.
    expect(prisma.stagedUpload.deleteMany).not.toHaveBeenCalled();
  });

  it('kuota terlampaui → 413 pesan persis dan insert tidak dijalankan', async () => {
    // 90 byte sudah terpakai + 11 byte incoming = 101 > kuota 100.
    tx.stagedUpload.aggregate.mockResolvedValue({ _sum: { sizeBytes: 90n } });

    const res = await POST(uploadRequest());
    const body = await res.json();

    expect(res.status).toBe(413);
    expect(body).toEqual({ error: 'Kuota upload pengguna terlampaui.' });
    // Claim dicegah saat cek kuota gagal — inilah jaminan atomik check-and-claim.
    expect(tx.stagedUpload.create).not.toHaveBeenCalled();
    expect(prisma.stagedUpload.deleteMany).not.toHaveBeenCalled();
  });

  it('write file gagal setelah transaksi sukses → row di-insert dihapus dan error terpetakan 500', async () => {
    vi.mocked(writeFile).mockRejectedValue(new Error('disk-full'));

    // Sejak konversi V2 (plan 009), error tak tertangani tidak lagi
    // meng-crash handler: withErrorMapping memetakan ke 500 terstandar.
    const res = await POST(uploadRequest());
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body).toEqual({ error: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' });
    // Row yang barusan di-insert dalam transaksi dibersihkan agar tidak orphan.
    expect(prisma.stagedUpload.deleteMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { storedPath: 'staged/pegawai-1/a.pdf' } }),
    );
  });
});
