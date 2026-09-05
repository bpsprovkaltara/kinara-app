/**
 * Unit tests: snapshot kontrak respons route legacy pra-konversi V2 (plan 009).
 *
 * Klien mobile (kinara-mobile) hidup di atas bentuk respons route ini — file
 * mem-PIN status + body + header persis SEBELUM konversi Route V2. Konversi
 * wajib menjaga setiap assertion tetap hijau TANPA perubahan (gerbang Step 4
 * plan 009). Semua dependency eksternal (auth, prisma, cache, composition,
 * fs, upstream Menara) di-mock — route legacy yang diuji di sini:
 * auth/me, auth/login, rencana-kinerja, search, upload, uploads/[...path],
 * cron/integrations/menara, cron/uploads/cleanup,
 * integrations/menara/sync, integrations/menara/unit-mappings.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { ok, err } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';

const { authenticateMock } = vi.hoisted(() => ({ authenticateMock: vi.fn() }));

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
vi.mock('@/infrastructure/database/prisma/client', () => ({
  prisma: {
    user: { findFirst: vi.fn(), findUnique: vi.fn() },
    aktivitasLampiran: { findFirst: vi.fn() },
    stagedUpload: { deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock('@/infrastructure/auth/mobile-jwt', () => ({ signMobileToken: vi.fn() }));
vi.mock('@/infrastructure/auth/login-rate-limit', () => ({
  loginRateLimiter: {
    key: vi.fn(async () => 'email-key'),
    ipKey: vi.fn(async () => 'ip-key'),
    isBlocked: vi.fn(async () => false),
    isBlockedIp: vi.fn(async () => false),
    recordFailure: vi.fn(async () => undefined),
    clear: vi.fn(async () => undefined),
  },
}));
// Login di-mock; wiring asli composition/auth tetap dimuat (spread) agar
// snapshot auth/me menguji kode production pasca-ekstraksi use case.
vi.mock('@/application/composition/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/application/composition/auth')>();
  return { ...actual, resolveAuthenticateCredentials: vi.fn(() => authenticateMock) };
});
vi.mock('@/infrastructure/cache/cache-aside', () => ({
  cacheAside: vi.fn(async (o: { load: () => Promise<unknown> }) => ({
    value: await o.load(),
    cacheStatus: 'BYPASS',
  })),
  getCacheVersion: vi.fn(async () => 'v1'),
}));
vi.mock('@/application/composition/rencana-kinerja', () => ({
  resolveGetRencanaKinerjaHierarchyUseCase: vi.fn(),
}));
vi.mock('@/application/composition/search', () => ({
  resolveGlobalSearchUseCase: vi.fn(),
}));
vi.mock('@/application/composition/menara-sync', () => ({
  resolveMenaraSyncService: vi.fn(),
  getMenaraSyncStatus: vi.fn(),
  saveMenaraUnitMappings: vi.fn(),
}));
vi.mock('@/interface-adapters/http/cron-auth', () => ({ isValidCronSecret: vi.fn() }));
vi.mock('@/application/policies/role-policy', () => ({ isAdminOrHR: vi.fn() }));
vi.mock('@/application/policies/access-aktivitas-policy', async (importOriginal) => ({
  // composition/policies mengimpor seluruh ekspor modul ini; partial mock
  // tanpa spread membuat modul itu gagal dimuat di graph test.
  ...(await importOriginal<Record<string, unknown>>()),
  evaluateAktivitasAccessPolicy: vi.fn(),
}));
vi.mock('@/infrastructure/uploads/upload-security', () => ({
  detectUploadType: vi.fn(),
  buildStoredUploadPath: vi.fn(() => 'staged/pegawai-1/a.pdf'),
  resolveContainedUploadPath: vi.fn((_dir: string, stored: string) => `/uploads/${stored}`),
  isUploadOwnedBy: vi.fn(),
}));
vi.mock('@/infrastructure/uploads/staged-upload-service', async (importOriginal) => ({
  // composition/policies mengimpor seluruh ekspor modul ini; partial mock
  // tanpa spread membuat modul itu gagal dimuat di graph test.
  ...(await importOriginal<Record<string, unknown>>()),
  assertUploadQuota: vi.fn(),
  stageUpload: vi.fn(),
  cleanupOrphanedUploads: vi.fn(),
}));
vi.mock('fs/promises', () => ({
  readFile: vi.fn(),
  writeFile: vi.fn(),
  mkdir: vi.fn(),
  unlink: vi.fn(),
}));

import { GET as meGET } from '@/app/api/v1/auth/me/route';
import { POST as loginPOST } from '@/app/api/v1/auth/login/route';
import { GET as rencanaGET } from '@/app/api/v1/rencana-kinerja/route';
import { GET as searchGET } from '@/app/api/v1/search/route';
import { POST as uploadPOST } from '@/app/api/v1/upload/route';
import { GET as uploadsGET } from '@/app/api/v1/uploads/[...path]/route';
import { POST as cronMenaraPOST } from '@/app/api/v1/cron/integrations/menara/route';
import { POST as cronCleanupPOST } from '@/app/api/v1/cron/uploads/cleanup/route';
import { GET as menaraSyncGET, POST as menaraSyncPOST } from '@/app/api/v1/integrations/menara/sync/route';
import { PUT as unitMappingsPUT } from '@/app/api/v1/integrations/menara/unit-mappings/route';

import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { cacheAside } from '@/infrastructure/cache/cache-aside';
import { resolveGetRencanaKinerjaHierarchyUseCase } from '@/application/composition/rencana-kinerja';
import { resolveGlobalSearchUseCase } from '@/application/composition/search';
import {
  resolveMenaraSyncService,
  getMenaraSyncStatus,
  saveMenaraUnitMappings,
} from '@/application/composition/menara-sync';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';
import { isAdminOrHR } from '@/application/policies/role-policy';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';
import {
  detectUploadType,
  isUploadOwnedBy,
} from '@/infrastructure/uploads/upload-security';
import { assertUploadQuota, stageUpload, cleanupOrphanedUploads } from '@/infrastructure/uploads/staged-upload-service';
import { signMobileToken } from '@/infrastructure/auth/mobile-jwt';
import { loginRateLimiter } from '@/infrastructure/auth/login-rate-limit';
import { readFile, writeFile, mkdir, unlink } from 'fs/promises';

const session = {
  user: {
    id: 'user-1',
    pegawai: { id: 'pegawai-1', role: 'PEGAWAI', unitKerja: { id: 'uk-1' } },
  },
} as never;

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
    unitKerja: { id: 'uk-1', code: '6500', name: 'BPS Kaltara' },
  },
};

// Route upload hanya membaca `req.formData().get('file')`; stub minimal
// menghindari modifikasi mock next/server bersama (pola upload-route.test).
function uploadRequest(file?: { name: string; type: string; size: number }): NextRequest {
  const fileObj = file
    ? { name: file.name, type: file.type, size: file.size, arrayBuffer: async () => new ArrayBuffer(0) }
    : null;
  return { formData: async () => ({ get: () => fileObj }) } as unknown as NextRequest;
}

// Tx client tiruan untuk prisma.$transaction pada route upload.
const tx = {
  stagedUpload: { create: vi.fn(async () => ({})) },
  $executeRawUnsafe: vi.fn(async () => undefined),
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue(session);
  vi.mocked(isAdminOrHR).mockReturnValue(true);
  vi.mocked(isValidCronSecret).mockReturnValue(true);
  vi.mocked(detectUploadType).mockReturnValue({ extension: 'pdf', mimeType: 'application/pdf' });
  vi.mocked(isUploadOwnedBy).mockReturnValue(true);
  vi.mocked(cacheAside).mockImplementation(
    async (o: { load: () => Promise<unknown> }) => ({ value: await o.load(), cacheStatus: 'BYPASS' }),
  );
  vi.mocked(prisma.$transaction).mockImplementation(
    async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx),
  );
  vi.mocked(prisma.stagedUpload.deleteMany).mockResolvedValue({ count: 1 });
  vi.mocked(stageUpload).mockResolvedValue(undefined);
  vi.mocked(writeFile).mockResolvedValue(undefined);
  vi.mocked(mkdir).mockResolvedValue(undefined);
  vi.mocked(unlink).mockResolvedValue(undefined);
  vi.mocked(readFile).mockResolvedValue(Buffer.from('PDFDATA') as never);
  vi.mocked(evaluateAktivitasAccessPolicy).mockResolvedValue({ allowed: true } as never);
  vi.mocked(prisma.user.findFirst).mockResolvedValue(activeUser as never);
  vi.mocked(getMenaraSyncStatus).mockResolvedValue({
    status: 'IDLE',
    cursor: null,
    isStale: true,
    lastSuccessAt: null,
    summary: null,
    readOnly: false,
  } as never);
});

describe('snapshot kontrak respons route legacy — auth/me', () => {
  it('200 sukses: envelope {success,data} + header no-store (kontrak mobile)', async () => {
    const res = await meGET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: activeUser });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('401 tanpa session: body {success:false,error} + no-store', async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const res = await meGET();
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ success: false, error: 'Unauthorized' });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('401 saat pegawai non-AKTIF/terhapus tidak lolos query', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
    const res = await meGET();
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ success: false, error: 'Unauthorized' });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});

describe('snapshot kontrak respons route legacy — auth/login', () => {
  const loginBody = JSON.stringify({ email: 'pegawai@example.test', password: 'secret' });

  function loginRequest(body = loginBody) {
    return new NextRequest('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      body,
      headers: { 'content-type': 'application/json' },
    });
  }

  it('200 sukses: token Bearer + user, header no-store', async () => {
    const identity = { id: 'user-1', email: 'pegawai@example.test', pegawai: { id: 'pegawai-1' } };
    authenticateMock.mockResolvedValueOnce(identity);
    vi.mocked(signMobileToken).mockResolvedValue({
      token: 'signed-token',
      expiresAt: '2030-01-01T00:00:00.000Z',
    } as never);

    const res = await loginPOST(loginRequest());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: {
        token: 'signed-token',
        tokenType: 'Bearer',
        expiresAt: '2030-01-01T00:00:00.000Z',
        user: identity,
      },
    });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('401 credentials salah: pesan generik + no-store', async () => {
    authenticateMock.mockResolvedValueOnce(null);

    const res = await loginPOST(loginRequest());
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ success: false, error: 'Email atau password salah' });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('429 rate limited: Retry-After 900', async () => {
    vi.mocked(loginRateLimiter.isBlocked).mockResolvedValueOnce(true);

    const res = await loginPOST(loginRequest());
    const body = await res.json();

    expect(res.status).toBe(429);
    expect(body).toEqual({ success: false, error: 'Terlalu banyak percobaan login' });
    expect(res.headers.get('retry-after')).toBe('900');
  });

  it('401 body bukan JSON: pesan generik yang sama', async () => {
    const res = await loginPOST(loginRequest('{not-json'));
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ success: false, error: 'Email atau password salah' });
  });
});

describe('snapshot kontrak respons route legacy — rencana-kinerja', () => {
  function rencanaRequest(query = '?periodeId=periode-1') {
    return new NextRequest(`http://localhost:3000/api/v1/rencana-kinerja${query}`);
  }

  it('200 sukses: data + total di root + X-Cache BYPASS', async () => {
    const hierarchy = [{ id: 'iku-1', name: 'IKU 1' }];
    vi.mocked(resolveGetRencanaKinerjaHierarchyUseCase).mockReturnValue({
      execute: vi.fn(async () => ok(hierarchy)),
    });

    const res = await rencanaGET(rencanaRequest());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: hierarchy, total: 1 });
    expect(res.headers.get('x-cache')).toBe('BYPASS');
    expect(res.headers.get('server-timing')).toContain('app;dur=');
  });

  it('400 tanpa periodeId: body {error} polos tanpa code', async () => {
    const res = await rencanaGET(rencanaRequest(''));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body).toEqual({ error: 'periodeId is required' });
  });

  it('401 tanpa session: body {error} polos', async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const res = await rencanaGET(rencanaRequest());
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ error: 'Unauthorized' });
  });

  it('error use case terpetakan: NOT_FOUND → 404 {error,code}', async () => {
    vi.mocked(resolveGetRencanaKinerjaHierarchyUseCase).mockReturnValue({
      execute: vi.fn(async () => err(new AppError('NOT_FOUND', 'Periode tidak ditemukan'))),
    });

    const res = await rencanaGET(rencanaRequest());
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body).toEqual({ error: 'Periode tidak ditemukan', code: 'NOT_FOUND' });
  });
});

describe('snapshot kontrak respons route legacy — search', () => {
  function searchRequest(query = '?q=kinara') {
    return new NextRequest(`http://localhost:3000/api/v1/search${query}`);
  }

  it('200 sukses: envelope ok() + X-Cache BYPASS', async () => {
    const results = { proyek: [{ id: 'p1' }], rkAnggota: [], rkKetua: [], tim: [], pegawai: [], aktivitas: [] };
    vi.mocked(resolveGlobalSearchUseCase).mockReturnValue({
      execute: vi.fn(async () => ok(results)),
    });

    const res = await searchGET(searchRequest());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: results });
    expect(res.headers.get('x-cache')).toBe('BYPASS');
  });

  it('200 query pendek (<2 karakter): hasil kosong tanpa panggil use case', async () => {
    const res = await searchGET(searchRequest('?q=a'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: { proyek: [], rkAnggota: [], rkKetua: [], tim: [], pegawai: [], aktivitas: [] },
    });
    expect(resolveGlobalSearchUseCase).not.toHaveBeenCalled();
  });

  it('401 tanpa session: body {error} polos', async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const res = await searchGET(searchRequest());
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ error: 'Unauthorized' });
  });
});

describe('snapshot kontrak respons route legacy — upload', () => {
  it('200 sukses: filePath di ROOT (kontrak mobile), bukan envelope data', async () => {
    const res = await uploadPOST(uploadRequest({ name: 'a.pdf', type: 'application/pdf', size: 11 }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      filePath: 'staged/pegawai-1/a.pdf',
      fileName: 'a.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 11,
    });
  });

  it('400 file tidak ada: pesan persis', async () => {
    const res = await uploadPOST(uploadRequest());
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body).toEqual({ error: 'File tidak ditemukan' });
  });

  it('400 format tidak didukung: pesan persis', async () => {
    const res = await uploadPOST(uploadRequest({ name: 'a.exe', type: 'application/x-msdownload', size: 11 }));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body).toEqual({ error: 'Format file tidak didukung. Gunakan PDF, Word, Excel, PNG, JPEG, atau MP4.' });
  });

  it('400 ukuran melebihi 10MB: pesan persis', async () => {
    const res = await uploadPOST(
      uploadRequest({ name: 'a.pdf', type: 'application/pdf', size: 10 * 1024 * 1024 + 1 }),
    );
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body).toEqual({ error: 'Ukuran file maksimal 10MB.' });
  });

  it('400 konten tidak sesuai signature: pesan persis', async () => {
    vi.mocked(detectUploadType).mockReturnValueOnce(null);
    const res = await uploadPOST(uploadRequest({ name: 'a.pdf', type: 'application/pdf', size: 11 }));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body).toEqual({ error: 'Isi file tidak sesuai format yang didukung.' });
  });

  it('413 kuota terlampaui: pesan persis', async () => {
    vi.mocked(stageUpload).mockRejectedValueOnce(new Error('Kuota upload pengguna terlampaui.'));
    const res = await uploadPOST(uploadRequest({ name: 'a.pdf', type: 'application/pdf', size: 11 }));
    const body = await res.json();

    expect(res.status).toBe(413);
    expect(body).toEqual({ error: 'Kuota upload pengguna terlampaui.' });
  });

  it('401 tanpa session: body {error} polos', async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const res = await uploadPOST(uploadRequest({ name: 'a.pdf', type: 'application/pdf', size: 11 }));
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ error: 'Unauthorized' });
  });
});

describe('snapshot kontrak respons route legacy — uploads/[...path]', () => {
  function uploadsRequest(path = ['staged', 'pegawai-1', 'a.pdf']) {
    return new NextRequest('http://localhost:3000/api/v1/uploads/' + path.join('/'));
  }

  it('200 file staged milik sendiri: header nosniff + private no-store + konten', async () => {
    vi.mocked(prisma.aktivitasLampiran.findFirst).mockResolvedValue(null);

    const res = await uploadsGET(uploadsRequest(), { params: Promise.resolve({ path: ['staged', 'pegawai-1', 'a.pdf'] }) });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('content-disposition')).toBe('inline; filename="a.pdf"');
    expect(await res.json()).toEqual(Buffer.from('PDFDATA'));
  });

  it('401 tanpa session: body {error} polos', async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const res = await uploadsGET(uploadsRequest(), { params: Promise.resolve({ path: ['a.pdf'] }) });
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ error: 'Unauthorized' });
  });

  it('403 tanpa pegawai di session', async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: 'user-1' } } as never);
    const res = await uploadsGET(uploadsRequest(), { params: Promise.resolve({ path: ['a.pdf'] }) });
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body).toEqual({ error: 'Forbidden' });
  });

  it('404 file tidak terbaca: pesan persis', async () => {
    vi.mocked(prisma.aktivitasLampiran.findFirst).mockResolvedValue(null);
    vi.mocked(readFile).mockRejectedValueOnce(new Error('ENOENT'));

    const res = await uploadsGET(uploadsRequest(), { params: Promise.resolve({ path: ['staged', 'pegawai-1', 'a.pdf'] }) });
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body).toEqual({ error: 'File tidak ditemukan' });
  });
});

describe('snapshot kontrak respons route legacy — cron/integrations/menara', () => {
  function cronRequest() {
    return new NextRequest('http://localhost:3000/api/v1/cron/integrations/menara', {
      method: 'POST',
      headers: { 'x-cron-secret': 'secret' },
    });
  }

  it('401 tanpa x-cron-secret valid (fail-closed)', async () => {
    vi.mocked(isValidCronSecret).mockReturnValueOnce(false);
    const res = await cronMenaraPOST(cronRequest());
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ error: 'Unauthorized' });
    expect(resolveMenaraSyncService).not.toHaveBeenCalled();
  });

  it('200 sukses: envelope ok()', async () => {
    vi.mocked(resolveMenaraSyncService).mockReturnValue({
      runIncremental: vi.fn(async () => ({ status: 'SUCCEEDED', counters: { updated: 3 } })),
    } as never);

    const res = await cronMenaraPOST(cronRequest());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: { status: 'SUCCEEDED', counters: { updated: 3 } } });
  });

  it('409 lease aktif: pesan + code SYNC_ALREADY_RUNNING', async () => {
    vi.mocked(resolveMenaraSyncService).mockReturnValue({
      runIncremental: vi.fn(async () => {
        throw Object.assign(new Error('conflict'), { code: 'SYNC_ALREADY_RUNNING' });
      }),
    } as never);

    const res = await cronMenaraPOST(cronRequest());
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body).toEqual({ error: 'Sinkronisasi Menara sedang berjalan', code: 'SYNC_ALREADY_RUNNING' });
  });

  it('502 kegagalan upstream: code MENARA_SYNC_FAILED', async () => {
    vi.mocked(resolveMenaraSyncService).mockReturnValue({
      runIncremental: vi.fn(async () => {
        throw new Error('upstream down');
      }),
    } as never);

    const res = await cronMenaraPOST(cronRequest());
    const body = await res.json();

    expect(res.status).toBe(502);
    expect(body).toEqual({ error: 'Sinkronisasi Menara gagal', code: 'MENARA_SYNC_FAILED' });
  });
});

describe('snapshot kontrak respons route legacy — cron/uploads/cleanup', () => {
  function cronRequest() {
    return new NextRequest('http://localhost:3000/api/v1/cron/uploads/cleanup', {
      method: 'POST',
      headers: { 'x-cron-secret': 'secret' },
    });
  }

  it('403 tanpa x-cron-secret valid (fail-closed)', async () => {
    vi.mocked(isValidCronSecret).mockReturnValueOnce(false);
    const res = await cronCleanupPOST(cronRequest());
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body).toEqual({ error: 'Forbidden' });
    expect(cleanupOrphanedUploads).not.toHaveBeenCalled();
  });

  it('200 sukses: envelope ok() dengan hasil cleanup', async () => {
    vi.mocked(cleanupOrphanedUploads).mockResolvedValueOnce({ deletedStaged: 2, deletedFiles: 2 } as never);

    const res = await cronCleanupPOST(cronRequest());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: { deletedStaged: 2, deletedFiles: 2 } });
  });
});

describe('snapshot kontrak respons route legacy — integrations/menara/sync', () => {
  function syncRequest(body?: string) {
    return new NextRequest('http://localhost:3000/api/v1/integrations/menara/sync', {
      method: 'POST',
      body: body ?? JSON.stringify({ mode: 'incremental' }),
      headers: { 'content-type': 'application/json' },
    });
  }

  it('GET 200 sukses: envelope ok() dengan status sync', async () => {
    const res = await menaraSyncGET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: {
        status: 'IDLE',
        cursor: null,
        isStale: true,
        lastSuccessAt: null,
        summary: null,
        readOnly: false,
      },
    });
  });

  it('GET 401/403: body {error} polos', async () => {
    // Once-varian: hanya panggilan auth pertama yang null, panggilan berikut
    // kembali ke session default agar state mock tidak bocor antar-assertion.
    vi.mocked(auth).mockResolvedValueOnce(null);
    const unauthorized = await menaraSyncGET();

    expect(unauthorized.status).toBe(401);
    expect(await unauthorized.json()).toEqual({ error: 'Unauthorized' });

    vi.mocked(isAdminOrHR).mockReturnValueOnce(false);
    const forbidden = await menaraSyncGET();

    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toEqual({ error: 'Forbidden' });
  });

  it('POST 400 body tidak valid: VALIDATION_ERROR + details', async () => {
    const res = await menaraSyncPOST(syncRequest(JSON.stringify({ mode: 'bogus' })));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe('Body sinkronisasi tidak valid');
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.details).toBeDefined();
  });

  it('POST 400 body bukan JSON: pesan Body JSON tidak valid', async () => {
    const res = await menaraSyncPOST(syncRequest('{not-json'));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe('Body JSON tidak valid');
    expect(body.code).toBe('VALIDATION_ERROR');
  });

  it('POST 200 incremental: envelope ok()', async () => {
    vi.mocked(resolveMenaraSyncService).mockReturnValue({
      runIncremental: vi.fn(async () => ({ counters: { updated: 1 } })),
    } as never);

    const res = await menaraSyncPOST(syncRequest());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: { counters: { updated: 1 } } });
  });

  it('POST 502 kegagalan sync non-kode: MENARA_SYNC_FAILED', async () => {
    vi.mocked(resolveMenaraSyncService).mockReturnValue({
      runIncremental: vi.fn(async () => {
        throw new Error('upstream down');
      }),
    } as never);

    const res = await menaraSyncPOST(syncRequest());
    const body = await res.json();

    expect(res.status).toBe(502);
    expect(body).toEqual({ error: 'Sinkronisasi Menara gagal', code: 'MENARA_SYNC_FAILED' });
  });
});

describe('snapshot kontrak respons route legacy — integrations/menara/unit-mappings', () => {
  const validBody = JSON.stringify({
    mappings: [{ menaraUnitKerjaId: 'menara-1', unitKerjaId: '11111111-1111-4111-8111-111111111111' }],
  });

  function mappingsRequest(body = validBody) {
    return new NextRequest('http://localhost:3000/api/v1/integrations/menara/unit-mappings', {
      method: 'PUT',
      body,
      headers: { 'content-type': 'application/json' },
    });
  }

  it('200 sukses: envelope ok() dengan {mapped}', async () => {
    vi.mocked(saveMenaraUnitMappings).mockResolvedValueOnce({ mapped: 1 });

    const res = await unitMappingsPUT(mappingsRequest());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: { mapped: 1 } });
  });

  it('401/403: body {error} polos', async () => {
    vi.mocked(auth).mockResolvedValueOnce(null);
    const unauthorized = await unitMappingsPUT(mappingsRequest());

    expect(unauthorized.status).toBe(401);
    expect(await unauthorized.json()).toEqual({ error: 'Unauthorized' });

    vi.mocked(isAdminOrHR).mockReturnValueOnce(false);
    const forbidden = await unitMappingsPUT(mappingsRequest());

    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toEqual({ error: 'Forbidden' });
  });

  it('400 mapping tidak valid: VALIDATION_ERROR + details', async () => {
    const res = await unitMappingsPUT(mappingsRequest(JSON.stringify({ mappings: [] })));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe('Mapping unit tidak valid');
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.details).toBeDefined();
  });

  it('404 unit kerja target tidak ada', async () => {
    vi.mocked(saveMenaraUnitMappings).mockRejectedValueOnce(new Error('UNIT_KERJA_NOT_FOUND'));

    const res = await unitMappingsPUT(mappingsRequest());
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body).toEqual({ error: 'Unit kerja target tidak ditemukan', code: 'NOT_FOUND' });
  });

  it('409 kegagalan mapping lain: CONFLICT', async () => {
    vi.mocked(saveMenaraUnitMappings).mockRejectedValueOnce(new Error('boom'));

    const res = await unitMappingsPUT(mappingsRequest());
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body).toEqual({ error: 'Mapping unit gagal', code: 'CONFLICT' });
  });
});
