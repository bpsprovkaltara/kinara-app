/**
 * Unit test: GlobalSearchUseCase
 *
 * Menguji:
 * 1. Happy path: repo.globalSearch dipanggil dengan params benar, result diteruskan
 * 2. Repo throw → APPLICATION_ERROR
 */

import { describe, expect, it, vi } from 'bun:test';
import { GlobalSearchUseCase } from '@/core/use-cases/search/GlobalSearch';
import type { ISearchRepository, GlobalSearchResult, GlobalSearchParams } from '@/core/repositories/ISearchRepository';
import { assertErr, assertOk } from '../../utils/result-assertions';

// ─── Fixture ─────────────────────────────────────────────────────────────────

function makeSearchResult(): GlobalSearchResult {
  return {
    proyek: [{ id: 'p-1', name: 'Proyek Alpha', code: 'PRY-001' }],
    kegiatan: [{ id: 'k-1', name: 'Kegiatan Alpha', code: 'KEG-001' }],
    rkAnggota: [{ id: 'rka-1', name: 'RKA Anggota 1', code: 'RKA-001' }],
    rkKetua: [{ id: 'rkk-1', name: 'RKK Ketua 1', code: 'RKK-001' }],
    tim: [{ id: 't-1', name: 'Tim Alpha' }],
    pegawai: [{ id: 'pg-1', namaLengkap: 'Budi Santoso', nip: '123456', jabatan: 'Staff' }],
    aktivitas: [{
      id: 'ak-1', name: 'Aktivitas 1', code: 'AKT-001', status: 'TODO',
      pegawaiId: 'pegawai-1', pegawaiNama: 'Budi Santoso', rkAnggotaNama: 'RKA Anggota 1',
    }],
    bahan: [{ id: 'bh-1', judul: 'Pedoman Alpha', url: 'https://contoh.test/pedoman', filePath: null, tags: ['pedoman'] }],
  };
}

const SCOPE = { pegawaiId: 'pegawai-1', role: 'PEGAWAI', unitKerjaId: null };

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('GlobalSearchUseCase', () => {
  it('happy path: repo.globalSearch dipanggil dengan params benar dan hasilnya diteruskan', async () => {
    const searchResult = makeSearchResult();
    const globalSearch = vi.fn(async () => searchResult);
    const repo = { globalSearch } as unknown as ISearchRepository;

    const params: GlobalSearchParams = { q: 'alpha', limit: 5, scope: SCOPE };
    const result = await new GlobalSearchUseCase(repo).execute(params);

    expect(result.ok).toBe(true);
    assertOk(result);
    // Nilai diteruskan verbatim dari repo
    expect(result.value).toBe(searchResult);
    // Verifikasi data individual
    expect(result.value.proyek).toHaveLength(1);
    expect(result.value.tim[0].name).toBe('Tim Alpha');
    // Pastikan params diteruskan utuh ke repo
    expect(globalSearch).toHaveBeenCalledWith(params);
  });

  it('meneruskan q, limit, dan scope ke repo.globalSearch dengan benar', async () => {
    const globalSearch = vi.fn(async () => makeSearchResult());
    const repo = { globalSearch } as unknown as ISearchRepository;

    const params: GlobalSearchParams = {
      q: 'kinerja',
      limit: 10,
      scope: { pegawaiId: 'pg-2', role: 'KEPALA', unitKerjaId: 'uk-1' },
    };

    await new GlobalSearchUseCase(repo).execute(params);

    expect(globalSearch).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'kinerja', limit: 10, scope: params.scope }),
    );
  });

  it('pencarian kosong (q kosong) masih diteruskan ke repo', async () => {
    const globalSearch = vi.fn(async () => ({
      proyek: [],
      kegiatan: [],
      rkAnggota: [],
      rkKetua: [],
      tim: [],
      pegawai: [],
      aktivitas: [],
      bahan: [],
    }));
    const repo = { globalSearch } as unknown as ISearchRepository;

    const result = await new GlobalSearchUseCase(repo).execute({ q: '', limit: 5, scope: SCOPE });

    expect(result.ok).toBe(true);
    expect(globalSearch).toHaveBeenCalledWith(expect.objectContaining({ q: '' }));
  });

  it('repo throw → APPLICATION_ERROR', async () => {
    const repo = {
      globalSearch: vi.fn(async () => { throw new Error('timeout DB'); }),
    } as unknown as ISearchRepository;

    const result = await new GlobalSearchUseCase(repo).execute({ q: 'test', limit: 5, scope: SCOPE });

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });
});
