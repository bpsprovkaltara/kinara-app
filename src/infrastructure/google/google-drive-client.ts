/**
 * Modul: Klien REST Google Drive v3 (fetch, tanpa SDK).
 * Tanggung jawab: Folder, unggah resumable, izin tautan lihat saja, dan hapus berkas.
 *   Dengan scope drive.file, Drive hanya menampilkan berkas/folder yang dibuat Kinara.
 */

export const DRIVE_API = 'https://www.googleapis.com/drive/v3';
export const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class DriveApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'DriveApiError';
  }
}

export interface DriveFile {
  id: string;
  webViewLink: string;
}

/** Literal kueri Drive memakai kutip tunggal; backslash dan kutip harus di-escape. */
export function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/** Tautan lihat standar Drive bila respons tidak memuat webViewLink. */
export function driveViewLink(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
}

export class GoogleDriveClient {
  constructor(private readonly fetchImpl: FetchLike = (input, init) => fetch(input, init)) {}

  private async request(url: string, accessToken: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${accessToken}`);
    const response = await this.fetchImpl(url, { ...init, headers });
    if (!response.ok && response.status !== 404) {
      throw new DriveApiError(response.status, `Drive API ${response.status}`);
    }
    return response;
  }

  /** `true` bila folder masih ada dan tidak di tempat sampah. */
  async folderExists(accessToken: string, folderId: string): Promise<boolean> {
    const url = `${DRIVE_API}/files/${encodeURIComponent(folderId)}?fields=id,trashed&supportsAllDrives=true`;
    const response = await this.request(url, accessToken);
    if (response.status === 404) return false;
    const json = (await response.json()) as { trashed?: boolean };
    return json.trashed !== true;
  }

  async findFolder(accessToken: string, name: string, parentId: string | null): Promise<string | null> {
    const clauses = [
      `name = '${escapeDriveQueryValue(name)}'`,
      `mimeType = '${DRIVE_FOLDER_MIME}'`,
      'trashed = false',
      `'${escapeDriveQueryValue(parentId ?? 'root')}' in parents`,
    ];
    const params = new URLSearchParams({ q: clauses.join(' and '), fields: 'files(id)', pageSize: '1', spaces: 'drive' });
    const response = await this.request(`${DRIVE_API}/files?${params.toString()}`, accessToken);
    if (response.status === 404) return null;
    const json = (await response.json()) as { files?: Array<{ id?: string }> };
    return json.files?.[0]?.id ?? null;
  }

  /** `true` bila folder sudah memuat berkas (bukan folder) dengan nama persis ini. */
  async fileNameTaken(accessToken: string, name: string, parentId: string): Promise<boolean> {
    const clauses = [
      `name = '${escapeDriveQueryValue(name)}'`,
      `mimeType != '${DRIVE_FOLDER_MIME}'`,
      'trashed = false',
      `'${escapeDriveQueryValue(parentId)}' in parents`,
    ];
    const params = new URLSearchParams({ q: clauses.join(' and '), fields: 'files(id)', pageSize: '1', spaces: 'drive' });
    const response = await this.request(`${DRIVE_API}/files?${params.toString()}`, accessToken);
    if (response.status === 404) return false;
    const json = (await response.json()) as { files?: Array<{ id?: string }> };
    return (json.files?.length ?? 0) > 0;
  }

  async createFolder(accessToken: string, name: string, parentId: string | null): Promise<string> {
    const response = await this.request(`${DRIVE_API}/files?fields=id&supportsAllDrives=true`, accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ name, mimeType: DRIVE_FOLDER_MIME, ...(parentId ? { parents: [parentId] } : {}) }),
    });
    const json = (await response.json().catch(() => ({}))) as { id?: string };
    if (!response.ok || !json.id) throw new DriveApiError(response.status, 'Folder Drive gagal dibuat');
    return json.id;
  }

  /** Unggahan resumable dalam satu PUT (berkas Kinara maksimal 10 MiB). */
  async uploadFile(
    accessToken: string,
    input: { name: string; mimeType: string; parentId: string; bytes: Uint8Array },
  ): Promise<DriveFile> {
    const start = await this.request(
      `${DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=id,webViewLink&supportsAllDrives=true`,
      accessToken,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': input.mimeType,
          'X-Upload-Content-Length': String(input.bytes.byteLength),
        },
        body: JSON.stringify({ name: input.name, mimeType: input.mimeType, parents: [input.parentId] }),
      },
    );
    const sessionUri = start.headers.get('Location');
    if (!start.ok || !sessionUri?.startsWith(`${DRIVE_UPLOAD_API}/`)) {
      throw new DriveApiError(start.status, 'Sesi unggah Drive gagal dibuat');
    }
    const upload = await this.request(sessionUri, accessToken, {
      method: 'PUT',
      headers: { 'Content-Type': input.mimeType, 'Content-Length': String(input.bytes.byteLength) },
      body: input.bytes as BodyInit,
    });
    const json = (await upload.json().catch(() => ({}))) as { id?: string; webViewLink?: string };
    if (!upload.ok || !json.id) throw new DriveApiError(upload.status, 'Unggahan Drive gagal');
    return { id: json.id, webViewLink: json.webViewLink || driveViewLink(json.id) };
  }

  /** Siapa pun yang memegang tautan dapat melihat; tidak muncul di pencarian. */
  async shareAnyoneReader(accessToken: string, fileId: string): Promise<void> {
    const response = await this.request(
      `${DRIVE_API}/files/${encodeURIComponent(fileId)}/permissions?supportsAllDrives=true`,
      accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify({ type: 'anyone', role: 'reader', allowFileDiscovery: false }),
      },
    );
    if (!response.ok) throw new DriveApiError(response.status, 'Izin berbagi Drive gagal diatur');
  }

  async deleteFile(accessToken: string, fileId: string): Promise<void> {
    const response = await this.request(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`, accessToken, {
      method: 'DELETE',
    });
    // 404 tidak membuktikan berkas hilang: pegawai bisa sudah menyambungkan akun Google lain.
    if (response.status === 404) throw new DriveApiError(404, 'Drive API 404');
  }
}
