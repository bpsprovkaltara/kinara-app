/**
 * Unit tests: GET /api/v1/jabatan — invalid bearer boundary
 * Fokus: auth() di dalam withErrorMapping → invalid bearer AppError dipetakan
 * ke 401, bukan 500. Representan sibling dari approve-proposal fix.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
vi.mock('@/application/composition/jabatan', () => ({
  resolveListJabatanUseCase: vi.fn(),
  resolveCreateJabatanUseCase: vi.fn(),
}));

import { GET } from '@/app/api/v1/jabatan/route';
import { auth } from '@/infrastructure/auth/auth';
import { AppError } from '@/application/errors/AppError';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/v1/jabatan — invalid bearer → 401', () => {
  it('invalid bearer AppError dipetakan ke 401 AUTHENTICATION_ERROR', async () => {
    vi.mocked(auth).mockRejectedValue(
      new AppError('AUTHENTICATION_ERROR', 'Token Bearer tidak valid') as never,
    );

    const req = { nextUrl: new URL('http://localhost/api/v1/jabatan') } as unknown as NextRequest;
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body.code).toBe('AUTHENTICATION_ERROR');
  });
});
