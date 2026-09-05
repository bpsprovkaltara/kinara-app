/**
 * Unit tests: GET /api/v1/laporan-bulanan
 * Fokus: clamp scope server-side (IDOR) — filter timId/pegawaiId non-admin
 * diverifikasi relasinya, dan default non-admin dipaksa viewerScoping.
 * Auth, policy membership, dan composition di-mock; tanpa DB.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/v1/laporan-bulanan/route';
import { auth } from '@/infrastructure/auth/auth';
import { getKetuaTimIds, isKetuaOfPegawai } from '@/application/policies/team-membership';
import { resolveListLaporanBulananUseCase } from '@/application/composition/laporan-bulanan';
import { NextRequest } from 'next/server';
import { ok } from '@/shared-kernel/result';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
vi.mock('@/application/policies/team-membership', async (importOriginal) => ({
  // composition/policies mengimpor seluruh ekspor modul ini; partial mock
  // tanpa spread membuat modul itu gagal dimuat di graph test.
  ...(await importOriginal<Record<string, unknown>>()),
  getKetuaTimIds: vi.fn(),
  isKetuaOfPegawai: vi.fn(),
  isKetuaTim: vi.fn(),
}));
vi.mock('@/application/composition/laporan-bulanan', () => ({
  resolveListLaporanBulananUseCase: vi.fn(),
  resolveGenerateLaporanBulananUseCase: vi.fn(),
}));

// UUID valid — schema Zod menolak non-uuid pada timId/pegawaiId.
const PEGAWAI_A = '00000000-0000-4000-8000-00000000000a';
const PEGAWAI_LAIN = '00000000-0000-4000-8000-00000000000b';
const ANGGOTA = '00000000-0000-4000-8000-00000000000c';
const TIM_A = '00000000-0000-4000-8000-00000000001a';
const TIM_LAIN = '00000000-0000-4000-8000-00000000001b';

const execute = vi.fn();

function sessionFor(pegawaiId: string, role: string) {
  return {
    user: {
      id: `user-${pegawaiId}`,
      pegawai: { id: pegawaiId, role },
    },
  };
}

function requestFor(query = '') {
  return new NextRequest(`http://localhost/api/v1/laporan-bulanan${query}`);
}

/** Filter yang diterima use case pada pemanggilan terakhir. */
function capturedFilters() {
  return execute.mock.calls.at(-1)?.[0];
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({} as never);
  vi.mocked(resolveListLaporanBulananUseCase).mockReturnValue({ execute } as never);
  execute.mockResolvedValue(ok({ data: [], total: 0 }));
});

describe('GET /api/v1/laporan-bulanan — clamp scope non-admin', () => {
  it('menolak 403 pegawai biasa yang memfilter pegawaiId orang lain', async () => {
    vi.mocked(auth).mockResolvedValue(sessionFor(PEGAWAI_A, 'PEGAWAI') as never);
    vi.mocked(getKetuaTimIds).mockResolvedValue([]);
    vi.mocked(isKetuaOfPegawai).mockResolvedValue(false);

    const res = await GET(requestFor(`?pegawaiId=${PEGAWAI_LAIN}`));
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.code).toBe('AUTHORIZATION_ERROR');
    expect(execute).not.toHaveBeenCalled();
  });

  it('menolak 403 pegawai biasa yang memfilter timId tim lain', async () => {
    vi.mocked(auth).mockResolvedValue(sessionFor(PEGAWAI_A, 'PEGAWAI') as never);
    vi.mocked(getKetuaTimIds).mockResolvedValue([TIM_A]);

    const res = await GET(requestFor(`?timId=${TIM_LAIN}`));
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.code).toBe('AUTHORIZATION_ERROR');
    expect(execute).not.toHaveBeenCalled();
  });

  it('mengizinkan ketua memfilter tim yang dipimpinnya', async () => {
    vi.mocked(auth).mockResolvedValue(sessionFor(PEGAWAI_A, 'PEGAWAI') as never);
    vi.mocked(getKetuaTimIds).mockResolvedValue([TIM_A]);

    const res = await GET(requestFor(`?timId=${TIM_A}`));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(capturedFilters().timId).toBe(TIM_A);
    expect(capturedFilters().viewerScoping).toBeUndefined();
  });

  it('non-admin tanpa filter menerima viewerScoping milik sendiri + tim ketua', async () => {
    vi.mocked(auth).mockResolvedValue(sessionFor(PEGAWAI_A, 'PEGAWAI') as never);
    vi.mocked(getKetuaTimIds).mockResolvedValue([TIM_A]);

    const res = await GET(requestFor());

    expect(res.status).toBe(200);
    expect(capturedFilters().viewerScoping).toEqual({
      pegawaiId: PEGAWAI_A,
      timIds: [TIM_A],
    });
  });

  it('admin tanpa filter tidak mendapat viewerScoping', async () => {
    vi.mocked(auth).mockResolvedValue(sessionFor(PEGAWAI_A, 'PPK') as never);

    const res = await GET(requestFor());

    expect(res.status).toBe(200);
    expect(getKetuaTimIds).not.toHaveBeenCalled();
    expect(capturedFilters().viewerScoping).toBeUndefined();
  });

  it('mengizinkan ketua memfilter pegawaiId anggotanya', async () => {
    vi.mocked(auth).mockResolvedValue(sessionFor(PEGAWAI_A, 'PEGAWAI') as never);
    vi.mocked(getKetuaTimIds).mockResolvedValue([TIM_A]);
    vi.mocked(isKetuaOfPegawai).mockResolvedValue(true);

    const res = await GET(requestFor(`?pegawaiId=${ANGGOTA}`));

    expect(res.status).toBe(200);
    expect(isKetuaOfPegawai).toHaveBeenCalledWith(expect.anything(), PEGAWAI_A, ANGGOTA);
    expect(capturedFilters().pegawaiId).toBe(ANGGOTA);
    expect(capturedFilters().viewerScoping).toBeUndefined();
  });

  it('pegawai biasa boleh memfilter pegawaiId dirinya sendiri', async () => {
    vi.mocked(auth).mockResolvedValue(sessionFor(PEGAWAI_A, 'PEGAWAI') as never);
    vi.mocked(getKetuaTimIds).mockResolvedValue([]);

    const res = await GET(requestFor(`?pegawaiId=${PEGAWAI_A}`));

    expect(res.status).toBe(200);
    expect(capturedFilters().pegawaiId).toBe(PEGAWAI_A);
  });
});
