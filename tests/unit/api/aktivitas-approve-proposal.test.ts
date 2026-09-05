/**
 * Unit tests: POST /api/v1/aktivitas/[id]/approve-proposal — validasi Zod
 * Fokus: body siklusId divalidasi via ApproveAktivitasProposalSchema; input
 * tidak valid → 400 VALIDATION_ERROR, input valid/aman lanjut ke use case.
 * Dependency eksternal (auth, policy, use case, notifikasi, cache) di-mock.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
// composition/policies memuat seluruh ekspor modul ini; partial mock tanpa
// spread importOriginal membuat modul itu gagal dimuat di graph test.
vi.mock('@/application/policies/access-aktivitas-policy', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  evaluateAktivitasAccessPolicy: vi.fn(),
}));
vi.mock('@/shared/utils/create-notification', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  notifyPegawaiById: vi.fn(),
}));
vi.mock('@/infrastructure/cache/api-cache-invalidation', () => ({
  invalidatePlanningViews: vi.fn(),
}));

const useCase = { execute: vi.fn() };
vi.mock('@/application/composition/aktivitas-lampiran', () => ({
  resolveApproveAktivitasProposalUseCase: () => useCase,
}));

import { POST } from '@/app/api/v1/aktivitas/[id]/approve-proposal/route';
import { auth } from '@/infrastructure/auth/auth';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';
import { AppError } from '@/application/errors/AppError';

const AKTIVITAS_ID = '550e8400-e29b-41d4-a716-446655440000';

function approveRequest(body: unknown): NextRequest {
  return { json: async () => body } as unknown as NextRequest;
}

function params() {
  return { params: Promise.resolve({ id: AKTIVITAS_ID }) };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { pegawai: { id: 'pegawai-1' } } } as never);
  vi.mocked(evaluateAktivitasAccessPolicy).mockResolvedValue({ context: { isKetua: true } } as never);
  useCase.execute.mockResolvedValue({
    ok: true,
    value: { aktivitas: { toJSON: () => ({ id: AKTIVITAS_ID }), rkAnggota: { anggota: [] } } },
  });
});

describe('POST /api/v1/aktivitas/[id]/approve-proposal — validasi Zod', () => {
  it('400 VALIDATION_ERROR untuk siklusId bertipe bukan string', async () => {
    const res = await POST(approveRequest({ siklusId: 123 }), params());
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(useCase.execute).not.toHaveBeenCalled();
  });

  it('400 VALIDATION_ERROR untuk siklusId bukan UUID', async () => {
    const res = await POST(approveRequest({ siklusId: 'not-a-uuid' }), params());

    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe('VALIDATION_ERROR');
    expect(useCase.execute).not.toHaveBeenCalled();
  });

  it('body kosong lanjut ke use case dengan siklusId undefined', async () => {
    const res = await POST(approveRequest({}), params());

    expect(res.status).toBe(200);
    expect(useCase.execute).toHaveBeenCalledWith(AKTIVITAS_ID, 'pegawai-1', undefined);
  });

  it('siklusId UUID valid diteruskan ke use case', async () => {
    const res = await POST(approveRequest({ siklusId: AKTIVITAS_ID }), params());

    expect(res.status).toBe(200);
    expect(useCase.execute).toHaveBeenCalledWith(AKTIVITAS_ID, 'pegawai-1', AKTIVITAS_ID);
  });

  it('invalid bearer → 401 AUTHENTICATION_ERROR (auth di dalam withErrorMapping)', async () => {
    vi.mocked(auth).mockRejectedValue(new AppError('AUTHENTICATION_ERROR', 'Token Bearer tidak valid') as never);

    const res = await POST(approveRequest({}), params());
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body.code).toBe('AUTHENTICATION_ERROR');
    expect(useCase.execute).not.toHaveBeenCalled();
  });
});
