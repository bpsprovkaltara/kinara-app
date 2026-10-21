/**
 * HTTP Bahan (pustaka rujukan): CRUD, filter, lampiran ke proyek/kegiatan, dan
 * pratinjau metadata URL. DNS dan fetch di-mock — tidak ada request jaringan nyata.
 */
import { randomUUID } from 'crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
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
    expect(fetchMock).toHaveBeenCalledWith('https://example.com/artikel', expect.objectContaining({ redirect: 'follow' }));

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
    const failed = await invoke(r.metadata, { method: 'POST', body: { url: 'https://example.com/lambat' } });
    expect(failed.status).toBe(200);
    expect(failed.json.data).toEqual({});
  });
});
