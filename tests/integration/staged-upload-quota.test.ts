/**
 * Integration test: POST /api/v1/upload — kuota TOCTOU konkurensi
 * Fokus: dua upload paralel tepat di batas kuota → tepat satu 413.
 * Menggunakan PostgreSQL kinara_test nyata; auth di-mock, prisma singleton real.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createTestPegawai, cleanupTestData } from '../utils/test-helpers';
import { rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

import { POST } from '@/app/api/v1/upload/route';
import { auth } from '@/infrastructure/auth/auth';

const prisma = new PrismaClient();
let testPegawaiId: string;
let uploadDir: string;

beforeAll(async () => {
  const pegawai = await createTestPegawai(prisma);
  testPegawaiId = pegawai.id;
});

afterAll(async () => {
  await prisma.stagedUpload.deleteMany({ where: { pegawaiId: testPegawaiId } });
  await cleanupTestData(prisma);
  await prisma.$disconnect();
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({
    user: { pegawai: { id: testPegawaiId } },
  } as never);
  process.env.UPLOAD_QUOTA_BYTES = '15';
  uploadDir = join(tmpdir(), `kinara-test-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);
  process.env.UPLOAD_DIR = uploadDir;
});

afterEach(async () => {
  await prisma.stagedUpload.deleteMany({ where: { pegawaiId: testPegawaiId } });
  if (uploadDir) await rm(uploadDir, { recursive: true, force: true }).catch(() => undefined);
  delete process.env.UPLOAD_QUOTA_BYTES;
  delete process.env.UPLOAD_DIR;
});

/** Membuat buffer PDF valid (signature %PDF) berukuran tepat `size` byte. */
function makePdfBuffer(size: number): Buffer {
  const header = Buffer.from('%PDF-1.0\n');
  if (size <= header.length) return header.subarray(0, size);
  return Buffer.concat([header, Buffer.alloc(size - header.length)]);
}

function uploadRequest(fileSize: number) {
  const buffer = makePdfBuffer(fileSize);
  const file = new File([buffer], 'test.pdf', { type: 'application/pdf' });
  const formData = new FormData();
  formData.append('file', file);
  return { formData: async () => formData } as never;
}

describe('POST /api/v1/upload — kuota konkurensi (integration)', () => {
  it('dua upload paralel tepat di batas kuota → tepat satu 413 dan satu 200', async () => {
    // Kuota 15 byte; dua file @10 byte → total 20 > 15.
    // Tanpa advisory lock, kedua transaksi bisa sama-sama lolos cek (TOCTOU).
    // Dengan advisory lock per-pegawai, kedua transaksi terserial: satu lolos,
    // satu ditolak 413.
    const [resA, resB] = await Promise.all([
      POST(uploadRequest(10)),
      POST(uploadRequest(10)),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([200, 413]);

    // Tepat satu row staged upload tersisa (yang sukses).
    const count = await prisma.stagedUpload.count({ where: { pegawaiId: testPegawaiId } });
    expect(count).toBe(1);
  });
});
