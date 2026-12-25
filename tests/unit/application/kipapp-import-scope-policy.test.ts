import { describe, expect, it, mock } from 'bun:test';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import {
  filterKipappPayloadByAuthorizedTeams,
  resolveKipappImportAccess,
} from '@/application/services/kipapp/kipapp-import-scope-policy';

function createMockPrisma(rows: Array<{ timId: string; tim: { kipappTimId: string | null } }>) {
  const findMany = mock(async () => rows);
  return {
    prisma: { anggotaTim: { findMany } } as never,
    findMany,
  };
}

describe('resolveKipappImportAccess', () => {
  it('memberi akses penuh bagi KEPALA dan UMUM tanpa query keanggotaan', async () => {
    const { prisma, findMany } = createMockPrisma([]);

    const kepala = await resolveKipappImportAccess(prisma, {
      user: { id: 'u-kepala', pegawai: { id: 'peg-kepala', role: 'KEPALA' } },
    });
    const umum = await resolveKipappImportAccess(
      prisma,
      { user: { id: 'u-hr', pegawai: { id: 'peg-hr', role: 'UMUM' } } },
      'tim-any',
    );

    expect(kepala).toEqual({ mode: 'full' });
    expect(umum).toEqual({ mode: 'full' });
    expect(findMany).not.toHaveBeenCalled();
  });

  it('mengizinkan Ketua Tim aktif hanya untuk daftar kipappTimId tim yang diketuainya', async () => {
    const { prisma, findMany } = createMockPrisma([
      { timId: 'tim-a', tim: { kipappTimId: '61088' } },
      { timId: 'tim-c', tim: { kipappTimId: '61099' } },
    ]);

    const access = await resolveKipappImportAccess(prisma, {
      user: { id: 'u-ketua', pegawai: { id: 'peg-ketua-a', role: 'PEGAWAI' } },
    });

    expect(access.mode).toBe('scoped');
    if (access.mode === 'scoped') {
      expect(Array.from(access.authorizedKipappTimIds).sort()).toEqual(['61088', '61099']);
    }
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          pegawaiId: 'peg-ketua-a',
          isKetua: true,
          deletedAt: null,
          tanggalSelesai: null,
          tim: { deletedAt: null, isActive: true, kipappTimId: { not: null } },
        }),
      }),
    );
  });

  it('mempersempit ke satu kipappTimId saat Ketua Tim menyertakan timId yang diketuainya', async () => {
    const { prisma } = createMockPrisma([
      { timId: 'tim-a', tim: { kipappTimId: '61088' } },
      { timId: 'tim-c', tim: { kipappTimId: '61099' } },
    ]);

    const access = await resolveKipappImportAccess(
      prisma,
      { user: { id: 'u-ketua', pegawai: { id: 'peg-ketua-a', role: 'PEGAWAI' } } },
      'tim-a',
    );

    expect(access.mode).toBe('scoped');
    if (access.mode === 'scoped') {
      expect(Array.from(access.authorizedKipappTimIds)).toEqual(['61088']);
    }
  });

  it('menolak Ketua Tim A dengan AuthorizationError bila menargetkan timId Tim B atau tim lokal tanpa kipappTimId', async () => {
    const { prisma } = createMockPrisma([{ timId: 'tim-a', tim: { kipappTimId: '61088' } }]);

    await expect(
      resolveKipappImportAccess(
        prisma,
        { user: { id: 'u-ketua', pegawai: { id: 'peg-ketua-a', role: 'PEGAWAI' } } },
        'tim-b',
      ),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it('menolak pegawai biasa dan mantan Ketua Tim (tidak ada tim aktif yang diketuai) dengan AuthorizationError', async () => {
    const { prisma } = createMockPrisma([]);

    await expect(
      resolveKipappImportAccess(prisma, {
        user: { id: 'u-biasa', pegawai: { id: 'peg-biasa', role: 'PEGAWAI' } },
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);

    await expect(
      resolveKipappImportAccess(prisma, {
        user: { id: 'u-no-peg', pegawai: null },
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe('filterKipappPayloadByAuthorizedTeams', () => {
  const authorized = new Set(['61088']);

  it('menyaring payload tim_matriks/proyek/rk_proyek hanya ke timkerjaid yang diizinkan (string & number)', () => {
    const payload = [
      { timkerjaid: 61088, namatim: 'Tim A' },
      { timkerjaid: ' 61088 ', proyekid: 'p1', namaproyek: 'Proyek A' },
      { timkerjaid: '99999', namatim: 'Tim B (asing)' },
      { timkerjaid: 77777, rkproyekid: 'rk-b' },
      { namaproyek: 'Tanpa timkerjaid' },
      null,
    ];

    const filtered = filterKipappPayloadByAuthorizedTeams(payload, authorized);

    expect(filtered.allowedPayload).toHaveLength(2);
    expect(filtered.filteredOutCount).toBe(4);
    expect(filtered.allowedPayload[0]).toMatchObject({ timkerjaid: 61088 });
    expect(filtered.allowedPayload[1]).toMatchObject({ proyekid: 'p1' });
  });

  it('melempar AuthorizationError bila seluruh entri berasal dari tim lain atau tanpa timkerjaid', () => {
    expect(() =>
      filterKipappPayloadByAuthorizedTeams(
        [
          { timkerjaid: '99999', namatim: 'Tim B' },
          { timkerjaid: 88888, rkproyekid: 'rk-b' },
        ],
        authorized,
      ),
    ).toThrow(AuthorizationError);
  });
});
