import { describe, expect, it } from 'bun:test';
import {
  DRIVE_UPLOAD_API,
  DriveApiError,
  driveViewLink,
  escapeDriveQueryValue,
  GoogleDriveClient,
} from '@/infrastructure/google/google-drive-client';
import { jsonResponse, queueFetch } from './fake-fetch';

describe('GoogleDriveClient', () => {
  it('meng-escape kutip dan backslash pada kueri folder', async () => {
    expect(escapeDriveQueryValue("Tim O'Neil \\ IPDS")).toBe("Tim O\\'Neil \\\\ IPDS");
    const { fetchImpl, calls } = queueFetch([jsonResponse({ files: [{ id: 'f1' }] }), jsonResponse({ files: [] })]);
    const client = new GoogleDriveClient(fetchImpl);
    expect(await client.findFolder('at', "O'Neil", 'root-1')).toBe('f1');
    expect(await client.findFolder('at', 'Kinara', null)).toBeNull();
    const q = new URL(calls[0].url).searchParams.get('q');
    expect(q).toContain("name = 'O\\'Neil'");
    expect(q).toContain("'root-1' in parents");
    expect(new URL(calls[1].url).searchParams.get('q')).toContain("'root' in parents");
    expect(calls[0].headers.get('Authorization')).toBe('Bearer at');
  });

  it('memeriksa nama berkas yang sudah dipakai di folder, bukan folder bernama sama', async () => {
    const { fetchImpl, calls } = queueFetch([jsonResponse({ files: [{ id: 'f' }] }), jsonResponse({ files: [] }), jsonResponse({}, 404)]);
    const client = new GoogleDriveClient(fetchImpl);
    expect(await client.fileNameTaken('at', "Lap'an.pdf", 'p1')).toBe(true);
    expect(await client.fileNameTaken('at', 'x.pdf', 'p1')).toBe(false);
    expect(await client.fileNameTaken('at', 'x.pdf', 'p1')).toBe(false);
    const q = new URL(calls[0].url).searchParams.get('q')!;
    expect(q).toContain("name = 'Lap\\'an.pdf'");
    expect(q).toContain("mimeType != 'application/vnd.google-apps.folder'");
    expect(q).toContain("'p1' in parents");
  });

  it('membuat folder dan memeriksa folder induk', async () => {
    const { fetchImpl, calls } = queueFetch([
      jsonResponse({ id: 'new' }),
      jsonResponse({ id: 'x', trashed: false }),
      jsonResponse({ id: 'x', trashed: true }),
      jsonResponse({ error: {} }, 404),
      jsonResponse({}),
    ]);
    const client = new GoogleDriveClient(fetchImpl);
    expect(await client.createFolder('at', 'Kinara', 'p')).toBe('new');
    expect(JSON.parse(String(calls[0].body))).toMatchObject({ name: 'Kinara', parents: ['p'] });
    expect(await client.folderExists('at', 'x')).toBe(true);
    expect(await client.folderExists('at', 'x')).toBe(false);
    expect(await client.folderExists('at', 'x')).toBe(false);
    await expect(client.createFolder('at', 'Kinara', null)).rejects.toBeInstanceOf(DriveApiError);
  });

  it('mengunggah secara resumable dan memakai tautan standar bila webViewLink kosong', async () => {
    const session = `${DRIVE_UPLOAD_API}/files?uploadType=resumable&upload_id=abc`;
    const { fetchImpl, calls } = queueFetch([
      new Response(null, { status: 200, headers: { Location: session } }),
      jsonResponse({ id: 'file-1' }),
    ]);
    const bytes = new Uint8Array([1, 2, 3]);
    const file = await new GoogleDriveClient(fetchImpl).uploadFile('at', { name: 'a.pdf', mimeType: 'application/pdf', parentId: 'p', bytes });
    expect(file).toEqual({ id: 'file-1', webViewLink: driveViewLink('file-1') });
    expect(calls[0].headers.get('X-Upload-Content-Length')).toBe('3');
    expect(JSON.parse(String(calls[0].body))).toEqual({ name: 'a.pdf', mimeType: 'application/pdf', parents: ['p'] });
    expect(calls[1]).toMatchObject({ url: session, method: 'PUT' });
  });

  it('menolak sesi unggah tanpa Location dari Google', async () => {
    const { fetchImpl } = queueFetch([new Response(null, { status: 200, headers: { Location: 'https://evil.example/x' } })]);
    await expect(new GoogleDriveClient(fetchImpl).uploadFile('at', { name: 'a', mimeType: 'image/png', parentId: 'p', bytes: new Uint8Array() }))
      .rejects.toThrow('Sesi unggah');
  });

  it('membagikan lihat saja tanpa ditemukan pencarian, menghapus, dan memetakan status gagal', async () => {
    const { fetchImpl, calls } = queueFetch([jsonResponse({ id: 'perm' }), new Response(null, { status: 204 }), jsonResponse({}, 403), jsonResponse({}, 404)]);
    const client = new GoogleDriveClient(fetchImpl);
    await client.shareAnyoneReader('at', 'file-1');
    expect(JSON.parse(String(calls[0].body))).toEqual({ type: 'anyone', role: 'reader', allowFileDiscovery: false });
    await client.deleteFile('at', 'file-1');
    expect(calls[1].method).toBe('DELETE');
    await expect(client.shareAnyoneReader('at', 'file-1')).rejects.toMatchObject({ status: 403 });
    // 404 berarti akun ini tidak melihat berkasnya, bukan bukti berkas sudah hilang.
    await expect(client.deleteFile('at', 'file-1')).rejects.toMatchObject({ status: 404 });
  });
});
