/**
 * HTTP Bahan (pustaka rujukan): CRUD, filter, lampiran ke proyek/kegiatan, dan
 * pratinjau metadata URL. DNS dan fetch di-mock — tidak ada request jaringan nyata.
 */
import { randomUUID } from 'crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
vi.mock('dns/promises', () => ({ default: { resolve4: vi.fn(), resolve6: vi.fn() } }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
let dns: { resolve4: ReturnType<typeof vi.fn>; resolve6: ReturnType<typeof vi.fn> };
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  dns = (await import('dns/promises')).default as never;
  const list = await import('@/app/api/v1/bahan/route');
  const detail = await import('@/app/api/v1/bahan/[id]/route');
  const proyek = await import('@/app/api/v1/proyek/[id]/bahan/route');
  const kegiatan = await import('@/app/api/v1/kegiatan/[id]/bahan/route');
  Object.assign(r, {
    list: list.GET, create: list.POST,
    tags: (await import('@/app/api/v1/bahan/tags/route')).GET,
    get: detail.GET, patch: detail.PATCH, delete: detail.DELETE,
    listProyek: proyek.GET, attachProyek: proyek.POST,
    listKegiatan: kegiatan.GET, attachKegiatan: kegiatan.POST,
    detachKegiatan: (await import('@/app/api/v1/kegiatan/[id]/bahan/[bahanId]/route')).DELETE,
    metadata: (await import('@/app/api/v1/bahan/fetch-metadata/route')).POST,
  });
  fx = await createOrgFixture(prisma, 'Bahan');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('Bahan CRUD', () => {
  it('membuat, memfilter, mengubah, dan menghapus bahan UNIT', async () => {
    as(null);
    expect((await invoke(r.list)).status).toBe(401);
    expect((await invoke(r.create, { method: 'POST', body: {} })).status).toBe(401);
    expect((await invoke(r.get, { params: { id: randomUUID() } })).status).toBe(401);
    expect((await invoke(r.patch, { method: 'PATCH', params: { id: randomUUID() }, body: {} })).status).toBe(401);
    expect((await invoke(r.delete, { method: 'DELETE', params: { id: randomUUID() } })).status).toBe(401);

    as(fx.anggota);
    expect((await invoke(r.create, { method: 'POST', body: { unitKerjaId: fx.unit.id, judul: '' } })).status).toBe(400);
    const created = await invoke(r.create, {
      method: 'POST',
      body: { unitKerjaId: fx.unit.id, judul: 'Bahan HTTP Pedoman', url: 'https://example.com/pedoman', tags: ['Pedoman', 'SAKERNAS'] },
    });
    expect(created.status).toBe(201);
    expect(created.json.data).toMatchObject({ judul: 'Bahan HTTP Pedoman', tags: ['pedoman', 'sakernas'], scope: 'UNIT' });
    const id = created.json.data.id;

    expect((await invoke(r.list, { path: '/api/v1/bahan?limit=0' })).status).toBe(400);
    const byTag = await invoke(r.list, { path: `/api/v1/bahan?unitKerjaId=${fx.unit.id}&tag=PEDOMAN&search=Pedoman` });
    expect(byTag.json.data.map((b: { id: string }) => b.id)).toEqual([id]);
    expect(byTag.json.total).toBe(1);

    expect((await invoke(r.get, { params: { id } })).json.data.judul).toBe('Bahan HTTP Pedoman');
    expect((await invoke(r.get, { params: { id: randomUUID() } })).status).toBe(404);
    expect((await invoke(r.patch, { method: 'PATCH', params: { id }, body: { url: 'bukan-url' } })).status).toBe(400);
    const patched = await invoke(r.patch, { method: 'PATCH', params: { id }, body: { judul: 'Bahan HTTP Pedoman v2' } });
    expect(patched.json.data.judul).toBe('Bahan HTTP Pedoman v2');

    expect((await invoke(r.delete, { method: 'DELETE', params: { id } })).status).toBe(204);
    expect((await invoke(r.get, { params: { id } })).status).toBe(404);
  });
});

describe('GET /api/v1/bahan/tags', () => {
  it('mengembalikan tag unik dari bahan aktif unit dan bahan pribadi milik viewer', async () => {
    await prisma.bahan.createMany({
      data: [
        { scope: 'UNIT' as const, tags: ['  Survei Audit  ', 'survei audit', ''] },
        { scope: 'PERSONAL' as const, createdById: fx.anggota.id, tags: ['Survei Audit Pribadi'] },
        { scope: 'PERSONAL' as const, createdById: fx.ketua.id, tags: ['Survei Audit Milik Ketua'] },
        { scope: 'UNIT' as const, deletedAt: new Date(), tags: ['Survei Audit Dihapus'] },
      ].map((record) => ({ ...record, unitKerjaId: fx.unit.id, judul: 'Fixture Tag' })),
    });

    const path = `/api/v1/bahan/tags?unitKerjaId=${fx.unit.id}`;
    as(null);
    expect((await invoke(r.tags, { path })).status).toBe(401);

    as(fx.anggota);
    expect((await invoke(r.tags, { path: '/api/v1/bahan/tags' })).status).toBe(400);
    expect((await invoke(r.tags, { path: `/api/v1/bahan/tags?unitKerjaId=${randomUUID()}` })).status).toBe(403);
    const res = await invoke(r.tags, { path: path + '&search=Survei%20Audit' });
    expect(res.status).toBe(200);
    expect(res.json.data).toEqual(['survei audit', 'survei audit pribadi']);

    const all = await invoke(r.tags, { path });
    expect(all.status).toBe(200);
    expect(all.json.data).toContain('survei audit pribadi');
    expect(all.json.data).not.toContain('survei audit milik ketua');

    as(fx.ketua);
    expect((await invoke(r.tags, { path: path + '&search=Survei%20Audit' })).json.data)
      .toEqual(['survei audit', 'survei audit milik ketua']);
  });
});

describe('Lampiran bahan ke proyek dan kegiatan', () => {
  it('hanya pihak yang berwenang atas proyek yang dapat melampirkan', async () => {
    const bahan = await prisma.bahan.create({ data: { unitKerjaId: fx.unit.id, judul: 'Bahan HTTP Lampiran', url: 'https://example.com/l' } });

    as(null);
    expect((await invoke(r.listProyek, { params: { id: fx.proyek.id } })).status).toBe(401);
    expect((await invoke(r.attachProyek, { method: 'POST', params: { id: fx.proyek.id }, body: {} })).status).toBe(401);
    expect((await invoke(r.listKegiatan, { params: { id: fx.kegiatan.id } })).status).toBe(401);
    expect((await invoke(r.attachKegiatan, { method: 'POST', params: { id: fx.kegiatan.id }, body: {} })).status).toBe(401);
    expect((await invoke(r.detachKegiatan, { method: 'DELETE', params: { id: fx.kegiatan.id, bahanId: bahan.id } })).status).toBe(401);

    as(fx.outsider);
    expect((await invoke(r.attachProyek, { method: 'POST', params: { id: fx.proyek.id }, body: { bahanId: bahan.id } })).status).toBe(403);
    expect((await invoke(r.attachKegiatan, { method: 'POST', params: { id: fx.kegiatan.id }, body: { bahanId: bahan.id } })).status).toBe(403);

    as(fx.ketua);
    expect((await invoke(r.attachProyek, { method: 'POST', params: { id: fx.proyek.id }, body: { bahanId: 'x' } })).status).toBe(400);
    expect((await invoke(r.attachProyek, { method: 'POST', params: { id: fx.proyek.id }, body: { bahanId: bahan.id } })).status).toBe(201);
    expect((await invoke(r.attachKegiatan, { method: 'POST', params: { id: fx.kegiatan.id }, body: { bahanId: 'x' } })).status).toBe(400);
    expect((await invoke(r.attachKegiatan, { method: 'POST', params: { id: fx.kegiatan.id }, body: { bahanId: bahan.id } })).status).toBe(201);

    const proyekList = await invoke(r.listProyek, { params: { id: fx.proyek.id } });
    expect(proyekList.json.total).toBe(1);
    const kegiatanList = await invoke(r.listKegiatan, { params: { id: fx.kegiatan.id } });
    expect(kegiatanList.json.total).toBe(1);

    as(fx.outsider);
    expect((await invoke(r.detachKegiatan, { method: 'DELETE', params: { id: fx.kegiatan.id, bahanId: bahan.id } })).status).toBe(403);
    as(fx.ketua);
    expect((await invoke(r.detachKegiatan, { method: 'DELETE', params: { id: randomUUID(), bahanId: bahan.id } })).status).toBe(404);
    expect((await invoke(r.detachKegiatan, { method: 'DELETE', params: { id: fx.kegiatan.id, bahanId: bahan.id } })).status).toBe(204);
    expect((await invoke(r.listKegiatan, { params: { id: fx.kegiatan.id } })).json.total).toBe(0);
  });
});

describe('POST /api/v1/bahan/fetch-metadata', () => {
  const html = '<html><head><title>Judul Halaman</title><meta property="og:description" content="Deskripsi OG"></head></html>';

  it('menolak URL kosong, tidak valid, non-http, dan host yang resolve ke IP privat', async () => {
    as(null);
    expect((await invoke(r.metadata, { method: 'POST', body: { url: 'https://example.com' } })).status).toBe(401);

    as(fx.anggota);
    expect((await invoke(r.metadata, { method: 'POST', body: {} })).status).toBe(400);
    expect((await invoke(r.metadata, { method: 'POST', body: { url: 'bukan url' } })).status).toBe(400);
    expect((await invoke(r.metadata, { method: 'POST', body: { url: 'ftp://example.com/x' } })).status).toBe(400);

    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254']) {
      dns.resolve4.mockResolvedValueOnce([ip]);
      dns.resolve6.mockResolvedValueOnce([]);
      expect((await invoke(r.metadata, { method: 'POST', body: { url: 'https://internal.example' } })).status).toBe(403);
    }
    for (const ip of ['::1', 'fd00::1', 'fe80::1']) {
      dns.resolve4.mockResolvedValueOnce([]);
      dns.resolve6.mockResolvedValueOnce([ip]);
      expect((await invoke(r.metadata, { method: 'POST', body: { url: 'https://internal6.example' } })).status).toBe(403);
    }
  });

  it('mengambil judul/deskripsi dari HTML publik dan mengembalikan objek kosong bila fetch gagal', async () => {
    as(fx.anggota);
    dns.resolve4.mockResolvedValue(['93.184.216.34']);
    dns.resolve6.mockRejectedValue(new Error('ENODATA'));
    const fetchMock = vi.fn().mockResolvedValue(new Response(html, { headers: { 'content-type': 'text/html' } }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await invoke(r.metadata, { method: 'POST', body: { url: 'https://example.com/artikel' } });
    expect(res.status).toBe(200);
    expect(res.json.data).toEqual({ judul: 'Judul Halaman', deskripsi: 'Deskripsi OG', faviconUrl: 'https://example.com/favicon.ico' });
    expect(fetchMock).toHaveBeenCalledWith('https://example.com/artikel', expect.objectContaining({ redirect: 'manual' }));

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
    const failed = await invoke(r.metadata, { method: 'POST', body: { url: 'https://example.com/lambat' } });
    expect(failed.status).toBe(200);
    expect(failed.json.data).toEqual({});
  });

  describe('SSRF', () => {
    // DNS palsu per hostname; hostname tak dikenal gagal resolve seperti DNS sungguhan.
    const resolveTo = (table: Record<string, { v4?: string[]; v6?: string[] }>) => {
      const fail = () => Promise.reject(Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' }));
      dns.resolve4.mockImplementation((h: string) => (table[h]?.v4 ? Promise.resolve(table[h].v4) : fail()));
      dns.resolve6.mockImplementation((h: string) => (table[h]?.v6 ? Promise.resolve(table[h].v6) : fail()));
    };
    const redirect = (location: string, status = 302) => new Response(null, { status, headers: { location } });
    const post = (url: string) => invoke(r.metadata, { method: 'POST', body: { url } });

    afterEach(() => {
      dns.resolve4.mockReset();
      dns.resolve6.mockReset();
    });

    it('memblokir literal IPv6 dalam kurung siku tanpa melakukan fetch', async () => {
      as(fx.anggota);
      resolveTo({});
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);
      for (const url of ['http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://[fe80::1]/', 'http://[::]/']) {
        expect((await post(url)).status, url).toBe(403);
      }
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('memblokir rentang non-publik lain (0/8, CGNAT, benchmark, multicast, IPv4-mapped)', async () => {
      as(fx.anggota);
      vi.stubGlobal('fetch', vi.fn());
      for (const ip of ['0.0.0.0', '100.64.0.1', '198.18.0.1', '224.0.0.1', '255.255.255.255']) {
        resolveTo({ 'host.example': { v4: [ip] } });
        expect((await post('https://host.example')).status, ip).toBe(403);
      }
      for (const ip of ['::ffff:7f00:1', '::', 'ff02::1']) {
        resolveTo({ 'host.example': { v6: [ip] } });
        expect((await post('https://host.example')).status, ip).toBe(403);
      }
    });

    it('host yang tidak bisa di-resolve tidak di-fetch (fail-closed), respons tetap kosong', async () => {
      as(fx.anggota);
      resolveTo({});
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);
      const res = await post('https://hanya-di-etc-hosts.internal/');
      expect(res.status).toBe(200);
      expect(res.json.data).toEqual({});
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('redirect ke alamat internal diblokir dan tidak diikuti', async () => {
      as(fx.anggota);
      resolveTo({ 'publik.example': { v4: ['93.184.216.34'] }, '169.254.169.254': { v4: ['169.254.169.254'] } });
      const fetchMock = vi.fn().mockResolvedValueOnce(redirect('http://169.254.169.254/latest/meta-data/'));
      vi.stubGlobal('fetch', fetchMock);
      expect((await post('https://publik.example/r')).status).toBe(403);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: 'manual' });
    });

    it('redirect ke skema non-http dan redirect berlebih tidak diikuti', async () => {
      as(fx.anggota);
      resolveTo({ 'publik.example': { v4: ['93.184.216.34'] } });
      const ftp = vi.fn().mockResolvedValueOnce(redirect('ftp://publik.example/x'));
      vi.stubGlobal('fetch', ftp);
      expect((await post('https://publik.example/a')).status).toBe(400);
      expect(ftp).toHaveBeenCalledTimes(1);

      const loop = vi.fn().mockImplementation(() => Promise.resolve(redirect('/lagi', 301)));
      vi.stubGlobal('fetch', loop);
      const res = await post('https://publik.example/a');
      expect(res.status).toBe(200);
      expect(res.json.data).toEqual({});
      expect(loop).toHaveBeenCalledTimes(4); // permintaan awal + 3 redirect
    });

    it('redirect relatif ke host publik diikuti dan metadata diambil dari halaman akhir', async () => {
      as(fx.anggota);
      resolveTo({ 'publik.example': { v4: ['93.184.216.34'] }, 'www.publik.example': { v4: ['93.184.216.35'] } });
      const fetchMock = vi.fn()
        .mockResolvedValueOnce(redirect('https://www.publik.example/baru', 301))
        .mockResolvedValueOnce(new Response(html, { headers: { 'content-type': 'text/html' } }));
      vi.stubGlobal('fetch', fetchMock);
      const res = await post('https://publik.example/lama');
      expect(res.status).toBe(200);
      expect(res.json.data).toMatchObject({ judul: 'Judul Halaman', faviconUrl: 'https://www.publik.example/favicon.ico' });
      expect(fetchMock.mock.calls[1][0]).toBe('https://www.publik.example/baru');
    });
  });
});
