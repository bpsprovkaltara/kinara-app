/**
 * HTTP aksi Aktivitas: quick status, lampiran (URL dan file staged), submit
 * review, verifikasi ketua, serta upload/unduh file bukti. UPLOAD_DIR diarahkan
 * ke direktori sementara agar test tidak menulis ke working tree.
 */
import { mkdtemp, rm, stat } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;
let uploadDir: string;
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6300010000050001', 'hex');

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

async function newAktivitas(status = 'IN_PROGRESS') {
  return prisma.aktivitas.create({
    data: { rkAnggotaId: fx.rkAnggota.id, kegiatanId: fx.kegiatan.id, code: `ACT-HTTP-${randomUUID().slice(0, 8)}`, name: 'Aktivitas HTTP Aksi', status: status as never },
  });
}

async function upload(file: File) {
  const form = new FormData();
  form.append('file', file);
  const res = (await r.upload(new Request('http://localhost/api/v1/upload', { method: 'POST', body: form }) as never)) as { status: number; json: () => Promise<any> };
  return { status: res.status, json: await res.json() };
}

beforeAll(async () => {
  uploadDir = await mkdtemp(join(tmpdir(), 'kinara-upload-test-'));
  process.env.UPLOAD_DIR = uploadDir;
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  const lampiran = await import('@/app/api/v1/aktivitas/[id]/lampiran/route');
  Object.assign(r, {
    status: (await import('@/app/api/v1/aktivitas/[id]/status/route')).PATCH,
    submit: (await import('@/app/api/v1/aktivitas/[id]/submit-review/route')).POST,
    verify: (await import('@/app/api/v1/aktivitas/[id]/verify/route')).POST,
    listLampiran: lampiran.GET, addLampiran: lampiran.POST,
    deleteLampiran: (await import('@/app/api/v1/aktivitas/[id]/lampiran/[lampiranId]/route')).DELETE,
    upload: (await import('@/app/api/v1/upload/route')).POST,
    download: (await import('@/app/api/v1/uploads/[...path]/route')).GET,
  });
  fx = await createOrgFixture(prisma, 'Aksi');
});

afterAll(async () => {
  delete process.env.UPLOAD_DIR;
  await rm(uploadDir, { recursive: true, force: true });
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('PATCH /api/v1/aktivitas/[id]/status', () => {
  it('pemilik mengubah status cepat; status terlarang, id invalid, dan non-pemilik ditolak', async () => {
    const akt = await newAktivitas('TODO');
    const params = { id: akt.id };

    as(null);
    expect((await invoke(r.status, { method: 'PATCH', params, body: { status: 'IN_PROGRESS' } })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.status, { method: 'PATCH', params: { id: 'x' }, body: { status: 'IN_PROGRESS' } })).status).toBe(400);
    expect((await invoke(r.status, { method: 'PATCH', params, body: { status: 'DONE' } })).status).toBe(400);
    expect((await invoke(r.status, { method: 'PATCH', params: { id: randomUUID() }, body: { status: 'BLOCKED' } })).status).toBe(404);

    as(fx.ketua);
    expect((await invoke(r.status, { method: 'PATCH', params, body: { status: 'BLOCKED' } })).status).toBe(403);

    as(fx.anggota);
    const res = await invoke(r.status, { method: 'PATCH', params, body: { status: 'BLOCKED' } });
    expect(res.status).toBe(200);
    expect((await prisma.aktivitas.findUnique({ where: { id: akt.id } }))?.status).toBe('BLOCKED');
  });
});

describe('Pegawai CUTI pada aktivitas tertaut', () => {
  it('tetap mengubah status cepat dan menghapus bukti ditolak dari rekan; pegawai NON_AKTIF ditolak', async () => {
    const akt = await newAktivitas('TODO');
    const params = { id: akt.id };
    const buktiBaru = () => prisma.aktivitasLampiran.create({
      data: { aktivitasId: akt.id, jenis: 'LINK', judul: 'Bukti cuti', url: 'https://example.com/x', status: 'REJECTED', uploadedById: fx.ketua.id },
    });
    const ubah = () => invoke(r.status, { method: 'PATCH', params, body: { status: 'IN_PROGRESS' } });
    const hapus = async () => invoke(r.deleteLampiran, { method: 'DELETE', params: { ...params, lampiranId: (await buktiBaru()).id } });
    const jadikan = (status: 'AKTIF' | 'CUTI' | 'NON_AKTIF') => prisma.pegawai.update({ where: { id: fx.anggota.id }, data: { status } });

    as(fx.anggota);
    try {
      await jadikan('CUTI');
      expect((await ubah()).status).toBe(200);
      expect((await hapus()).status).toBe(200);
      await jadikan('NON_AKTIF');
      expect((await ubah()).status).toBe(403);
      expect((await hapus()).status).toBe(403);
    } finally {
      await jadikan('AKTIF');
    }
  });
});

describe('Lampiran, submit review, dan verifikasi', () => {
  it('submit review menuntut bukti; ketua memverifikasi menjadi DONE dengan rentang nilai', async () => {
    const akt = await newAktivitas();
    const params = { id: akt.id };

    as(null);
    expect((await invoke(r.listLampiran, { params })).status).toBe(401);
    expect((await invoke(r.addLampiran, { method: 'POST', params, body: {} })).status).toBe(401);
    expect((await invoke(r.submit, { method: 'POST', params })).status).toBe(401);
    expect((await invoke(r.verify, { method: 'POST', params })).status).toBe(401);

    as(fx.outsider);
    expect((await invoke(r.listLampiran, { params })).status).toBe(403);
    expect((await invoke(r.addLampiran, { method: 'POST', params, body: { jenis: 'LINK', judul: 'X', url: 'https://example.com' } })).status).toBe(403);
    expect((await invoke(r.submit, { method: 'POST', params })).status).toBe(403);

    as(fx.anggota);
    expect((await invoke(r.submit, { method: 'POST', params })).status).toBe(400);
    expect((await invoke(r.addLampiran, { method: 'POST', params, body: { jenis: 'LINK', judul: 'X', url: 'javascript:alert(1)' } })).status).toBe(400);
    const added = await invoke(r.addLampiran, { method: 'POST', params, body: { jenis: 'LINK', judul: 'Bukti HTTP', url: 'https://example.com/bukti' } });
    expect(added.status).toBe(201);
    expect(added.json.data).toMatchObject({ judul: 'Bukti HTTP', status: 'PENDING' });
    const list = await invoke(r.listLampiran, { params });
    expect(list.json.data.map((l: { id: string }) => l.id)).toEqual([added.json.data.id]);

    const submitted = await invoke(r.submit, { method: 'POST', params });
    expect(submitted.status).toBe(200);
    expect(submitted.json.data.status).toBe('REVIEW');
    // ketua tim mendapat notifikasi verifikasi (push memakai Null sender tanpa FIREBASE_SERVICE_ACCOUNT)
    expect(await prisma.notification.count({ where: { userId: fx.ketua.userId } })).toBeGreaterThanOrEqual(1);

    // verifikasi: hanya ketua; lampiran pending memblokir; rentang nilai wajib
    expect((await invoke(r.verify, { method: 'POST', params, body: { rentangNilai: 'NILAI_95_100' } })).status).toBe(403);
    as(fx.ketua);
    expect((await invoke(r.verify, { method: 'POST', params, body: { rentangNilai: 'NILAI_95_100' } })).status).toBe(400);
    await prisma.aktivitasLampiran.update({ where: { id: added.json.data.id }, data: { status: 'APPROVED' } });
    expect((await invoke(r.verify, { method: 'POST', params, body: { rentangNilai: 'BUKAN' } })).status).toBe(400);
    expect((await invoke(r.verify, { method: 'POST', params, body: {} })).status).toBe(400);
    const done = await invoke(r.verify, { method: 'POST', params, body: { rentangNilai: 'NILAI_95_100' } });
    expect(done.status).toBe(200);
    expect(done.json.outcome).toBe('DONE');
    expect(done.json.data).toMatchObject({ status: 'DONE', rentangNilai: 'NILAI_95_100', dinilaiById: fx.ketua.id });
  });

  it('lampiran ditolak membuat verifikasi berujung REVISI', async () => {
    const akt = await newAktivitas('REVIEW');
    await prisma.aktivitasLampiran.create({ data: { aktivitasId: akt.id, jenis: 'LINK', judul: 'Bukti HTTP Ditolak', url: 'https://example.com/x', status: 'REJECTED' } });
    as(fx.ketua);
    const res = await invoke(r.verify, { method: 'POST', params: { id: akt.id }, body: { rentangNilai: 'NILAI_95_100' } });
    expect(res.status).toBe(200);
    expect(res.json.outcome).toBe('REVISI');
    expect(res.json.data.status).toBe('REVISI');
  });
});

describe('DELETE /api/v1/aktivitas/[id]/lampiran/[lampiranId]', () => {
  const bukti = (aktivitasId: string, status: string, uploadedById = fx.anggota.id) => prisma.aktivitasLampiran.create({
    data: { aktivitasId, jenis: 'LINK', judul: `Bukti ${status}`, url: 'https://example.com/x', status: status as never, uploadedById },
  });
  const hapus = (aktivitasId: string, lampiranId: string) =>
    invoke(r.deleteLampiran, { method: 'DELETE', params: { id: aktivitasId, lampiranId } });

  it('hak hapus mengikuti pengunggah, anggota RK, dan status; daftar menandai canDelete yang sama', async () => {
    const rekan = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    await prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: fx.rkAnggota.id, pegawaiId: rekan.id } });
    const auditor = await createActor(prisma, fx.unitKerja, 'AUDITOR');
    const akt = await newAktivitas('REVISI');
    const pending = await bukti(akt.id, 'PENDING');
    const approved = await bukti(akt.id, 'APPROVED');
    const rejected = await bukti(akt.id, 'REJECTED');
    const canDelete = async () => {
      const { json } = await invoke(r.listLampiran, { params: { id: akt.id } });
      return Object.fromEntries(json.data.map((l: { status: string; canDelete: boolean }) => [l.status, l.canDelete]));
    };

    as(null);
    expect((await hapus(akt.id, pending.id)).status).toBe(401);
    for (const actor of [auditor, fx.outsider, fx.ketua, fx.kepala]) {
      as(actor);
      expect((await hapus(akt.id, pending.id)).status).toBe(403);
      expect((await hapus(akt.id, rejected.id)).status).toBe(403);
    }
    as(fx.ketua);
    expect(await canDelete()).toEqual({ PENDING: false, APPROVED: false, REJECTED: false });
    as(rekan);
    expect(await canDelete()).toEqual({ PENDING: false, APPROVED: false, REJECTED: true });
    expect((await hapus(akt.id, pending.id)).status).toBe(403);
    as(fx.anggota);
    expect(await canDelete()).toEqual({ PENDING: true, APPROVED: false, REJECTED: true });
    expect((await hapus(akt.id, approved.id)).status).toBe(409);
    expect((await hapus((await newAktivitas()).id, pending.id)).status).toBe(404);

    // Bukti ditolak menahan kirim verifikasi sampai dihapus, walau bukti lain sudah cukup.
    const tertahan = await invoke(r.submit, { method: 'POST', params: { id: akt.id } });
    expect(tertahan.status).toBe(400);
    expect(tertahan.json.error).toContain('ditolak');
    as(rekan);
    const res = await hapus(akt.id, rejected.id);
    expect(res.status).toBe(200);
    expect(res.json.data).toEqual({ fileLeftBehind: false });
    expect((await prisma.aktivitasLampiran.findUniqueOrThrow({ where: { id: rejected.id } })).deletedAt).not.toBeNull();
    expect((await hapus(akt.id, rejected.id)).status).toBe(404);
    as(fx.anggota);
    expect((await invoke(r.submit, { method: 'POST', params: { id: akt.id } })).status).toBe(200);

    // Aktivitas sudah Direview: bukti yang menunggu ikut terkunci.
    expect((await hapus(akt.id, pending.id)).status).toBe(409);
    expect((await prisma.aktivitasLampiran.findUniqueOrThrow({ where: { id: pending.id } })).deletedAt).toBeNull();
  });

  it('berkas yang tersimpan di Kinara hilang permanen dan kuotanya kembali', async () => {
    as(fx.anggota);
    const { json } = await upload(new File([PNG], 'salah.png', { type: 'image/png' }));
    const akt = await newAktivitas();
    const added = await invoke(r.addLampiran, {
      method: 'POST', params: { id: akt.id }, body: { jenis: 'FOTO', judul: 'Salah', filePath: json.filePath },
    });
    expect((await hapus(akt.id, added.json.data.id)).json.data).toEqual({ fileLeftBehind: false });
    expect(await stat(join(uploadDir, json.filePath)).then(() => 'ada', () => 'hilang')).toBe('hilang');
    expect(await prisma.stagedUpload.count({ where: { storedPath: json.filePath } })).toBe(0);
  });
});

describe('Upload dan unduh file bukti', () => {
  it('upload memverifikasi tipe dan isi; file staged hanya bisa diklaim sekali dan dibaca pemilik/akses aktivitas', async () => {
    as(null);
    expect((await upload(new File([PNG], 'bukti.png', { type: 'image/png' }))).status).toBe(401);

    as(fx.anggota);
    expect((await upload(new File(['halo'], 'catatan.txt', { type: 'text/plain' }))).status).toBe(400);
    const spoofed = await upload(new File(['bukan png'], 'palsu.png', { type: 'image/png' }));
    expect(spoofed.status).toBe(400);
    const form = new FormData();
    const empty = (await r.upload(new Request('http://localhost/api/v1/upload', { method: 'POST', body: form }) as never)) as { status: number };
    expect(empty.status).toBe(400);

    const ok = await upload(new File([PNG], 'bukti.png', { type: 'image/png' }));
    expect(ok.status).toBe(200);
    expect(ok.json).toMatchObject({ success: true, mimeType: 'image/png', fileName: 'bukti.png' });
    const filePath: string = ok.json.filePath;
    expect(filePath).not.toContain('bukti');
    expect(await prisma.stagedUpload.count({ where: { storedPath: filePath, pegawaiId: fx.anggota.id } })).toBe(1);

    // unduh sebelum diklaim: hanya pemilik
    const pathParams = { path: filePath.split('/') };
    as(null);
    expect((await invoke(r.download, { params: pathParams })).status).toBe(401);
    as(fx.outsider);
    expect((await invoke(r.download, { params: pathParams })).status).toBe(403);
    as(fx.anggota);
    const own = await invoke(r.download, { params: pathParams });
    expect(own.status).toBe(200);
    expect(own.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(own.headers.get('Cache-Control')).toBe('private, no-store');
    expect(own.headers.get('Content-Type')).toBe('image/png');

    // klaim ke lampiran: pegawai lain tidak bisa, pemilik sekali saja
    const akt = await newAktivitas();
    const body = { jenis: 'FOTO', judul: 'Foto HTTP', filePath };
    as(fx.ketua);
    expect((await invoke(r.addLampiran, { method: 'POST', params: { id: akt.id }, body })).status).toBe(403);
    as(fx.anggota);
    const claimed = await invoke(r.addLampiran, { method: 'POST', params: { id: akt.id }, body });
    expect(claimed.status).toBe(201);
    expect(claimed.json.data).toMatchObject({ filePath, mimeType: 'image/png', originalFileName: 'bukti.png' });
    expect((await invoke(r.addLampiran, { method: 'POST', params: { id: akt.id }, body })).status).toBe(403);

    // setelah terlampir: akses mengikuti policy aktivitas (ketua boleh, luar tim tidak)
    as(fx.ketua);
    expect((await invoke(r.download, { params: pathParams })).status).toBe(200);
    as(fx.outsider);
    expect((await invoke(r.download, { params: pathParams })).status).toBe(403);

    // path traversal dan file yang tak ada
    as(fx.anggota);
    expect((await invoke(r.download, { params: { path: ['staged', fx.anggota.id, '..', '..', '..', 'etc', 'passwd'] } })).status).not.toBe(200);
    expect((await invoke(r.download, { params: { path: ['staged', fx.anggota.id, 'tidak-ada.png'] } })).status).toBe(404);
  });
});
