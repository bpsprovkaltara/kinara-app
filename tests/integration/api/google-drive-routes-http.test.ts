/**
 * HTTP Google Drive: feature switch, koneksi OAuth (state + PKCE), unggah bukti dukung
 * ke Drive pegawai tanpa cadangan lokal, hapus bukti beserta berkasnya, dan pemutusan koneksi.
 * Semua panggilan Google memakai fetch palsu — tidak ada request jaringan nyata.
 */
import { mkdtemp, rm, stat } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { sharedAccessTokenCache } from '@/infrastructure/google/google-drive-evidence-storage';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;
let auditor: Actor;
let uploadDir: string;
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6300010000050001', 'hex');
const GOOGLE_ENV = {
  GOOGLE_DRIVE_CLIENT_ID: 'kinara-test-client',
  GOOGLE_DRIVE_CLIENT_SECRET: 'kinara-test-secret',
  GOOGLE_TOKEN_ENC_KEY: Buffer.alloc(32, 5).toString('base64'),
  GOOGLE_DRIVE_REDIRECT_URI: 'https://kinara.test/api/v1/google-drive/callback',
};

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

/** Google palsu: mencatat panggilan dan bisa diatur gagal per langkah. */
const google = {
  calls: [] as Array<{ method: string; url: string; body: string }>,
  refresh: 'ok' as 'ok' | 'invalid_grant',
  permission: 'ok' as 'ok' | 'fail',
  remove: 'ok' as 'ok' | 'missing',
  sub: 'google-sub-1',
  seq: 0,
  reset() {
    this.calls = [];
    this.refresh = 'ok';
    this.permission = 'ok';
    this.remove = 'ok';
    this.sub = 'google-sub-1';
  },
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

function idToken(sub: string) {
  const enc = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
  return `${enc({ alg: 'RS256' })}.${enc({ aud: GOOGLE_ENV.GOOGLE_DRIVE_CLIENT_ID, iss: 'https://accounts.google.com', sub, email: 'pegawai@bps.go.id', email_verified: true })}.sig`;
}

async function fakeGoogleFetch(input: string | URL | Request, init: RequestInit = {}) {
  const url = String(input instanceof Request ? input.url : input);
  const method = init.method ?? 'GET';
  const body = typeof init.body === 'string' ? init.body : '';
  google.calls.push({ method, url, body });
  if (url === 'https://oauth2.googleapis.com/token') {
    const form = new URLSearchParams(body);
    if (form.get('grant_type') === 'authorization_code') {
      return json({
        access_token: 'access-1', expires_in: 3600, refresh_token: `refresh-${google.sub}`,
        scope: 'openid email https://www.googleapis.com/auth/drive.file', id_token: idToken(google.sub),
      });
    }
    return google.refresh === 'ok' ? json({ access_token: 'access-2', expires_in: 3600 }) : json({ error: 'invalid_grant' }, 400);
  }
  if (url === 'https://oauth2.googleapis.com/revoke') return json({});
  if (url.startsWith('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable')) {
    if (method === 'POST') return new Response(null, { status: 200, headers: { Location: `${url}&upload_id=u${++google.seq}` } });
    const id = `drive-file-${google.seq}`;
    return json({ id, webViewLink: `https://drive.google.com/file/d/${id}/view?usp=drivesdk` });
  }
  if (url.includes('/permissions')) return google.permission === 'ok' ? json({ id: 'anyone' }) : json({ error: {} }, 500);
  if (url.startsWith('https://www.googleapis.com/drive/v3/files?q=')) return json({ files: [] });
  if (url.startsWith('https://www.googleapis.com/drive/v3/files?fields=id')) return json({ id: `folder-${++google.seq}` });
  if (url.startsWith('https://www.googleapis.com/drive/v3/files/')) {
    if (method === 'DELETE') return new Response(null, { status: google.remove === 'ok' ? 204 : 404 });
    return json({ id: 'x', trashed: false });
  }
  throw new Error(`fetch tak terduga: ${method} ${url}`);
}

async function upload() {
  const form = new FormData();
  form.append('file', new File([PNG], 'Foto kegiatan.png', { type: 'image/png' }));
  const res = (await r.upload(new Request('http://localhost/api/v1/upload', { method: 'POST', body: form }) as never)) as Response;
  return (await res.json()) as { filePath: string; fileName: string; mimeType: string; sizeBytes: number };
}

async function connectAs(actor: Actor) {
  as(actor);
  const start = await invoke(r.connect, { path: '/api/v1/google-drive/connect?returnTo=/task' });
  const location = new URL(start.headers.get('location')!);
  const cookie = start.headers.get('set-cookie')!.split(';')[0];
  const state = location.searchParams.get('state')!;
  return invoke(r.callback, { path: `/api/v1/google-drive/callback?state=${state}&code=kode-1`, headers: { cookie } });
}

beforeAll(async () => {
  uploadDir = await mkdtemp(join(tmpdir(), 'kinara-gdrive-test-'));
  process.env.UPLOAD_DIR = uploadDir;
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  const status = await import('@/app/api/v1/google-drive/route');
  Object.assign(r, {
    status: status.GET,
    disconnect: status.DELETE,
    connect: (await import('@/app/api/v1/google-drive/connect/route')).GET,
    callback: (await import('@/app/api/v1/google-drive/callback/route')).GET,
    addLampiran: (await import('@/app/api/v1/aktivitas/[id]/lampiran/route')).POST,
    deleteLampiran: (await import('@/app/api/v1/aktivitas/[id]/lampiran/[lampiranId]/route')).DELETE,
    upload: (await import('@/app/api/v1/upload/route')).POST,
    toggleActive: (await import('@/app/api/v1/pegawai/[id]/toggle-active/route')).PATCH,
    updatePegawai: (await import('@/app/api/v1/pegawai/[id]/route')).PATCH,
    deletePegawai: (await import('@/app/api/v1/pegawai/[id]/route')).DELETE,
  });
  fx = await createOrgFixture(prisma, 'GDrive');
  auditor = await createActor(prisma, fx.unitKerja, 'AUDITOR');
});

beforeEach(() => {
  google.reset();
  vi.stubGlobal('fetch', fakeGoogleFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of Object.keys(GOOGLE_ENV)) delete process.env[key];
});

afterAll(async () => {
  delete process.env.UPLOAD_DIR;
  await rm(uploadDir, { recursive: true, force: true });
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('Google Drive mati (variabel belum diisi)', () => {
  it('status melaporkan nonaktif dan semua aksi Drive ditolak', async () => {
    as(null);
    expect((await invoke(r.status)).status).toBe(401);
    expect((await invoke(r.connect)).status).toBe(401);
    expect((await invoke(r.callback)).status).toBe(401);
    expect((await invoke(r.disconnect, { method: 'DELETE' })).status).toBe(401);

    as(fx.anggota);
    expect((await invoke(r.status)).json.data).toEqual({ enabled: false, connection: null });
    expect((await invoke(r.connect)).status).toBe(404);
    expect((await invoke(r.callback)).status).toBe(404);
    expect((await invoke(r.disconnect, { method: 'DELETE' })).status).toBe(404);

    const staged = await upload();
    const res = await invoke(r.addLampiran, {
      method: 'POST', params: { id: fx.aktivitas.id },
      body: { jenis: 'FOTO', judul: 'Foto', filePath: staged.filePath, storage: 'GDRIVE' },
    });
    expect(res.status).toBe(400);
    expect(res.json.error).toBe('Integrasi Google Drive belum diaktifkan');
    expect(google.calls).toHaveLength(0);
  });
});

describe('Google Drive hidup', () => {
  beforeEach(() => {
    Object.assign(process.env, GOOGLE_ENV);
  });

  it('AUDITOR tidak bisa menghubungkan atau memutus Drive', async () => {
    as(auditor);
    expect((await invoke(r.connect)).status).toBe(403);
    expect((await invoke(r.callback)).status).toBe(403);
    expect((await invoke(r.disconnect, { method: 'DELETE' })).status).toBe(403);
    expect((await invoke(r.status)).json.data).toMatchObject({ enabled: true, connection: { connected: false } });
  });

  it('menolak callback tanpa cookie state dan tidak menukar kode', async () => {
    as(fx.ketua);
    const res = await invoke(r.callback, { path: '/api/v1/google-drive/callback?state=palsu&code=x' });
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://kinara.test/task?drive=gagal');
    expect(google.calls).toHaveLength(0);
  });

  it('menghubungkan, mengunggah ke Drive, menolak simpan lokal saat Drive gagal, lalu memutus', async () => {
    as(fx.anggota);
    const start = await invoke(r.connect, { path: '/api/v1/google-drive/connect?returnTo=/task?tab=papan' });
    expect(start.status).toBe(307);
    const location = new URL(start.headers.get('location')!);
    expect(location.host).toBe('accounts.google.com');
    expect(location.searchParams.get('scope')).toContain('drive.file');
    const setCookie = start.headers.get('set-cookie')!;
    expect(setCookie).toContain('kinara_gdrive_oauth=');
    expect(setCookie).toContain('Path=/api/v1/google-drive');
    expect(setCookie.toLowerCase()).toContain('httponly');

    const callback = await invoke(r.callback, {
      path: `/api/v1/google-drive/callback?state=${location.searchParams.get('state')}&code=kode-1`,
      headers: { cookie: setCookie.split(';')[0] },
    });
    expect(callback.status).toBe(307);
    expect(callback.headers.get('location')).toBe('https://kinara.test/task?tab=papan&drive=terhubung');
    const row = await prisma.googleDriveConnection.findFirstOrThrow({ where: { pegawaiId: fx.anggota.id, deletedAt: null } });
    expect(row).toMatchObject({ status: 'ACTIVE', googleSub: 'google-sub-1', googleEmail: 'pegawai@bps.go.id' });
    expect(row.refreshTokenEncrypted).not.toContain('refresh-google-sub-1');
    expect((await invoke(r.status)).json.data.connection).toMatchObject({ connected: true, googleEmail: 'pegawai@bps.go.id' });

    // Unggah ke Drive: folder tahun/bulan/proyek/kegiatan, berkas dibagikan lihat saja, salinan lokal dihapus.
    const staged = await upload();
    const created = await invoke(r.addLampiran, {
      method: 'POST', params: { id: fx.aktivitas.id },
      body: { jenis: 'FOTO', judul: 'Foto kegiatan', filePath: staged.filePath, storage: 'GDRIVE' },
    });
    expect(created.status).toBe(201);
    expect(created.json.data).toMatchObject({ storage: 'GDRIVE', filePath: null, driveOwnerPegawaiId: fx.anggota.id });
    expect(created.json.data.url).toStartWith('https://drive.google.com/file/d/drive-file-');
    expect(await prisma.stagedUpload.findUnique({ where: { storedPath: staged.filePath } })).toBeNull();
    const created_at = fx.aktivitas.dueDate ?? fx.aktivitas.createdAt;
    const yyyy = String(created_at.getUTCFullYear());
    const mm = String(created_at.getUTCMonth() + 1).padStart(2, '0');
    const folderNames = google.calls
      .filter((c) => c.method === 'POST' && c.url.startsWith('https://www.googleapis.com/drive/v3/files?fields=id'))
      .map((c) => JSON.parse(c.body).name);
    expect(folderNames).toEqual(['Kinara - Bukti Dukung', yyyy, expect.stringMatching(new RegExp(`^${mm} - `)), fx.proyek.name, fx.kegiatan.name]);
    const uploadMeta = google.calls.find((c) => c.method === 'POST' && c.url.includes('uploadType=resumable'))!;
    expect(JSON.parse(uploadMeta.body).name).toBe(`${yyyy}-${mm} - ${fx.aktivitas.name} - Foto kegiatan.png`);
    expect(google.calls.find((c) => c.url.includes('/permissions'))!.body).toContain('"allowFileDiscovery":false');
    expect(await stat(join(uploadDir, staged.filePath)).then(() => 'ada', () => 'hilang')).toBe('hilang');

    // Drive gagal mengatur izin: 409 + reason, berkas Drive dihapus, staged tetap bisa dicoba lagi.
    google.permission = 'fail';
    const staged2 = await upload();
    const failed = await invoke(r.addLampiran, {
      method: 'POST', params: { id: fx.aktivitas.id },
      body: { jenis: 'FOTO', judul: 'Foto 2', filePath: staged2.filePath, storage: 'GDRIVE' },
    });
    expect(failed.status).toBe(409);
    expect(failed.json.details).toMatchObject({ reason: 'GOOGLE_DRIVE_UPLOAD_FAILED', storageFailure: 'UPSTREAM_ERROR' });
    expect(google.calls.some((c) => c.method === 'DELETE')).toBe(true);
    const local = await invoke(r.addLampiran, {
      method: 'POST', params: { id: fx.aktivitas.id },
      body: { jenis: 'FOTO', judul: 'Foto 2', filePath: staged2.filePath },
    });
    expect(local.status).toBe(409);
    expect(local.json.details).toMatchObject({ reason: 'GOOGLE_DRIVE_REQUIRED' });
    google.permission = 'ok';
    const retried = await invoke(r.addLampiran, {
      method: 'POST', params: { id: fx.aktivitas.id },
      body: { jenis: 'FOTO', judul: 'Foto 2', filePath: staged2.filePath, storage: 'GDRIVE' },
    });
    expect(retried.status).toBe(201);

    // Tautan tempel tetap bisa tanpa memakai Drive.
    const link = await invoke(r.addLampiran, {
      method: 'POST', params: { id: fx.aktivitas.id },
      body: { jenis: 'LINK', judul: 'Tautan', url: 'https://example.com/bukti' },
    });
    expect(link.json.data).toMatchObject({ storage: 'LINK' });

    // Hapus: berkas di Drive pemiliknya ikut hilang; kegagalan Drive hanya dilaporkan.
    google.calls = [];
    const removed = await invoke(r.deleteLampiran, {
      method: 'DELETE', params: { id: fx.aktivitas.id, lampiranId: created.json.data.id },
    });
    expect(removed.json.data).toEqual({ fileLeftBehind: false });
    expect(google.calls.filter((c) => c.method === 'DELETE').map((c) => c.url))
      .toEqual([expect.stringContaining(`/files/${created.json.data.driveFileId}?`)]);
    google.remove = 'missing';
    const leftBehind = await invoke(r.deleteLampiran, {
      method: 'DELETE', params: { id: fx.aktivitas.id, lampiranId: retried.json.data.id },
    });
    expect(leftBehind.status).toBe(200);
    expect(leftBehind.json.data).toEqual({ fileLeftBehind: true });
    expect((await prisma.aktivitasLampiran.findUniqueOrThrow({ where: { id: retried.json.data.id } })).deletedAt).not.toBeNull();

    // Pegawai lain tidak bisa memakai staged upload milik orang lain lewat Drive.
    const staged3 = await upload();
    as(fx.ketua);
    const foreign = await invoke(r.addLampiran, {
      method: 'POST', params: { id: fx.aktivitas.id },
      body: { jenis: 'FOTO', judul: 'Curian', filePath: staged3.filePath, storage: 'GDRIVE' },
    });
    expect(foreign.status).toBe(403);

    // Putus koneksi: token dicabut di Google dan baris soft-delete.
    as(fx.anggota);
    expect((await invoke(r.disconnect, { method: 'DELETE' })).status).toBe(204);
    expect(google.calls.some((c) => c.url === 'https://oauth2.googleapis.com/revoke')).toBe(true);
    expect(await prisma.googleDriveConnection.count({ where: { pegawaiId: fx.anggota.id, deletedAt: null } })).toBe(0);
    expect((await prisma.googleDriveConnection.findUniqueOrThrow({ where: { id: row.id } })).refreshTokenEncrypted).toBeNull();
    expect((await invoke(r.disconnect, { method: 'DELETE' })).status).toBe(404);
    const notConnected = await invoke(r.addLampiran, {
      method: 'POST', params: { id: fx.aktivitas.id },
      body: { jenis: 'FOTO', judul: 'Foto 3', filePath: staged3.filePath, storage: 'GDRIVE' },
    });
    expect(notConnected.json.details).toMatchObject({ storageFailure: 'NOT_CONNECTED' });
  });

  it('menyambung ulang mengganti koneksi aktif dan menandai ERROR saat izin dicabut', async () => {
    await connectAs(fx.ketua);
    google.sub = 'google-sub-2';
    const again = await connectAs(fx.ketua);
    expect(again.headers.get('location')).toBe('https://kinara.test/task?drive=terhubung');
    const rows = await prisma.googleDriveConnection.findMany({ where: { pegawaiId: fx.ketua.id } });
    expect(rows.filter((row) => row.deletedAt === null).map((row) => row.googleSub)).toEqual(['google-sub-2']);
    expect(google.calls.filter((c) => c.url === 'https://oauth2.googleapis.com/revoke')).toHaveLength(1);

    // Indeks parsial menjaga satu koneksi aktif per pegawai.
    const duplicate = await prisma.googleDriveConnection
      .create({ data: { pegawaiId: fx.ketua.id, googleSub: 'dup', scope: 'x', refreshTokenEncrypted: 'x' } })
      .then(() => null, (error: unknown) => error);
    expect(duplicate).toMatchObject({ code: 'P2002' });

    const ketuaAktivitas = await prisma.aktivitas.create({
      data: { pegawaiId: fx.ketua.id, code: `ACT-GD-${randomUUID().slice(0, 8)}`, name: 'Aktivitas belum tertaut', status: 'IN_PROGRESS' },
    });
    sharedAccessTokenCache.delete(rows.find((row) => row.deletedAt === null)!.id);
    google.refresh = 'invalid_grant';
    const staged = await upload();
    const res = await invoke(r.addLampiran, {
      method: 'POST', params: { id: ketuaAktivitas.id },
      body: { jenis: 'FOTO', judul: 'Foto', filePath: staged.filePath, storage: 'GDRIVE' },
    });
    expect(res.status).toBe(409);
    expect(res.json.details).toMatchObject({ storageFailure: 'RECONNECT_REQUIRED' });
    expect((await invoke(r.status)).json.data.connection).toMatchObject({ connected: false, status: 'ERROR' });
    expect(await prisma.stagedUpload.findUnique({ where: { storedPath: staged.filePath } })).not.toBeNull();
  });

  it('mencabut izin pegawai yang dinonaktifkan, pindah, atau dihapus; pegawai aktif dan cuti tetap terhubung', async () => {
    const admin = await createActor(prisma, fx.unitKerja, 'UMUM');
    const [aktif, cuti, nonaktif, pindah, terhapus] = await Promise.all(
      Array.from({ length: 5 }, () => createActor(prisma, fx.unitKerja, 'PEGAWAI')),
    );
    for (const actor of [aktif, cuti, nonaktif, pindah, terhapus]) {
      google.sub = `google-${actor.id}`;
      await connectAs(actor);
    }
    const connected = (actor: Actor) => prisma.googleDriveConnection.count({ where: { pegawaiId: actor.id, deletedAt: null } });
    const revoked = (actor: Actor) => google.calls.some((c) =>
      c.url === 'https://oauth2.googleapis.com/revoke' && c.body === `token=refresh-google-${actor.id}`);
    const form = (actor: Actor, status: string) => ({
      nip: actor.nip, namaLengkap: 'Pegawai Drive', jabatan: 'Kepala Dinas', jenisJabatan: 'JPT', golongan: 'IV/b',
      status, role: 'PEGAWAI', unitKerjaId: fx.unit.id, tanggalMasuk: '2020-01-01',
    });
    as(admin);

    expect((await invoke(r.updatePegawai, { method: 'PATCH', params: { id: cuti.id }, body: form(cuti, 'CUTI') })).status).toBe(200);
    expect(await connected(cuti)).toBe(1);

    expect((await invoke(r.toggleActive, { method: 'PATCH', params: { id: nonaktif.id }, body: { isActive: false } })).status).toBe(200);
    expect((await invoke(r.updatePegawai, { method: 'PATCH', params: { id: pindah.id }, body: form(pindah, 'PINDAH') })).status).toBe(200);
    expect((await invoke(r.deletePegawai, { method: 'DELETE', params: { id: terhapus.id } })).status).toBe(200);
    for (const actor of [nonaktif, pindah, terhapus]) {
      expect(await connected(actor)).toBe(0);
      expect(revoked(actor)).toBe(true);
      expect((await prisma.googleDriveConnection.findFirstOrThrow({ where: { pegawaiId: actor.id } })).refreshTokenEncrypted).toBeNull();
    }
    for (const actor of [aktif, cuti]) {
      expect(await connected(actor)).toBe(1);
      expect(revoked(actor)).toBe(false);
    }
  });
});
