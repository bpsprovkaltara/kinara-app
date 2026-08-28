/**
 * Unit tests: GET /api/v1/auth/me
 * Fokus: boundary profil mobile — session wajib, hanya Pegawai AKTIF yang
 * lolos query, dan response tidak boleh di-cache. Prisma singleton di-mock.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/v1/auth/me/route';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
vi.mock('@/infrastructure/database/prisma/client', () => ({
  prisma: { user: { findFirst: vi.fn() } },
}));

const activeUser = {
  id: 'user-1',
  email: 'pegawai@example.test',
  name: 'Pegawai',
  image: null,
  pegawai: {
    id: 'pegawai-1',
    nip: '123',
    namaLengkap: 'Pegawai',
    jabatan: 'Statistisi',
    role: 'PEGAWAI',
    unitKerja: { id: 'uk-1', code: '6500', name: 'BPS' },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { id: 'user-1' } } as never);
});

describe('GET /api/v1/auth/me', () => {
  it('mengembalikan 401 saat tidak ada session', async () => {
    vi.mocked(auth).mockResolvedValue(null);

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body.success).toBe(false);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  it('mengembalikan 401 no-store saat pegawai terhapus/non-AKTIF tidak ditemukan query aktif', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body.success).toBe(false);
    expect(res.headers.get('cache-control')).toBe('no-store');
    // Kontrak filter: hanya user aktif dengan pegawai AKTIF yang boleh lolos.
    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'user-1',
          deletedAt: null,
          isActive: true,
          pegawai: { deletedAt: null, status: 'AKTIF' },
        },
      }),
    );
  });

  it('mengembalikan 200 dengan profil pegawai terbaru saat sukses', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(activeUser as never);

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: activeUser });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});
