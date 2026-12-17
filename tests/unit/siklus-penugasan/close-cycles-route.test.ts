import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';
import { NextRequest } from 'next/server';

const mocks = hoisted(() => ({ cronValid: vi.fn(), lock: vi.fn(), execute: vi.fn() }));
vi.mock('@/interface-adapters/http/cron-auth', () => ({ isValidCronSecret: mocks.cronValid }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
vi.mock('@/shared/utils/cron-advisory-lock', () => ({ withCronAdvisoryLock: mocks.lock }));
vi.mock('@/application/composition/siklus-penugasan', () => ({
  resolveCloseDueCyclesForActiveTimsUseCase: () => ({ execute: mocks.execute }),
}));

const post = (query = '') => new NextRequest(`http://test/api/v1/cron/penugasan/close-cycles${query}`, { method: 'POST', headers: { 'x-cron-secret': 's' } });

describe('POST /api/v1/cron/penugasan/close-cycles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.cronValid.mockReturnValue(true);
    mocks.execute.mockResolvedValue({ closed: 2 });
    mocks.lock.mockImplementation(async (_prisma, _key, callback) => ({ acquired: true, result: await callback() }));
  });

  it('fail-closed tanpa secret valid', async () => {
    const { POST } = await import('@/app/api/v1/cron/penugasan/close-cycles/route');
    mocks.cronValid.mockReturnValueOnce(false);
    expect((await POST(post())).status).toBe(401);
    expect(mocks.lock).not.toHaveBeenCalled();
  });

  it.each([
    ['?jenis=MINGGUAN', 91_004, 'MINGGUAN'],
    ['?jenis=BULANAN', 91_005, 'BULANAN'],
    ['?jenis=TAHUNAN', 91_006, undefined],
    ['', 91_006, undefined],
  ])('query %s memakai lock %d dan filter jenis %s', async (query, lockKey, jenis) => {
    const { POST } = await import('@/app/api/v1/cron/penugasan/close-cycles/route');
    const res = await POST(post(query));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ closed: 2 });
    expect(mocks.lock).toHaveBeenCalledWith(expect.anything(), lockKey, expect.any(Function));
    expect(mocks.execute).toHaveBeenCalledWith(expect.any(Date), jenis);
  });

  it('409 bila lock dipegang job lain', async () => {
    const { POST } = await import('@/app/api/v1/cron/penugasan/close-cycles/route');
    mocks.lock.mockResolvedValueOnce({ acquired: false });
    expect((await POST(post())).status).toBe(409);
    expect(mocks.execute).not.toHaveBeenCalled();
  });
});
