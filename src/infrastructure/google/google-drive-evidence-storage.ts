/**
 * Modul: Adapter EvidenceStorage untuk Google Drive milik pegawai (Opsi A rencana).
 * Tanggung jawab: Ambil access token dari refresh token terenkripsi, siapkan folder
 *   `Kinara - Bukti Dukung/<tahun>/<bulan>/<proyek>/<kegiatan>`, unggah dengan nama unik,
 *   lalu bagikan sebagai lihat saja.
 *   Pindah ke Shared Drive kantor cukup dengan adapter lain untuk port yang sama.
 */

import {
  EvidenceStorage,
  EvidenceStorageError,
  type EvidenceFile,
  type StoredEvidence,
} from '@/core/ports/EvidenceStorage';
import type {
  GoogleDriveConnectionRecord,
  IGoogleDriveConnectionRepository,
} from '@/core/repositories/IGoogleDriveConnectionRepository';
import { GoogleDriveClient } from './google-drive-client';
import { GoogleOAuthClient, GoogleOAuthError } from './google-oauth-client';
import { TokenCipher } from './token-cipher';

export const DRIVE_ROOT_FOLDER_NAME = 'Kinara - Bukti Dukung';
/** Sisihkan satu menit agar token tidak kedaluwarsa di tengah unggahan. */
const TOKEN_SKEW_MS = 60_000;

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

/** Cache access token per koneksi di memori proses; refresh token tetap satu-satunya yang disimpan. */
export class AccessTokenCache {
  private readonly entries = new Map<string, CachedToken>();

  get(connectionId: string, now: number): string | null {
    const hit = this.entries.get(connectionId);
    if (!hit || hit.expiresAt - TOKEN_SKEW_MS <= now) return null;
    return hit.accessToken;
  }

  set(connectionId: string, accessToken: string, expiresAt: number): void {
    this.entries.set(connectionId, { accessToken, expiresAt });
  }

  delete(connectionId: string): void {
    this.entries.delete(connectionId);
  }
}

export const sharedAccessTokenCache = new AccessTokenCache();

/** Nama folder dari data domain: tanpa karakter kontrol atau garis miring, dibatasi panjangnya. */
export function sanitizeFolderName(name: string): string {
  const clean = name.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/[\\/]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 100);
  return clean || 'Tanpa nama';
}

/** Batas percobaan `nama (2)`, `nama (3)`, ... sebelum memakai penanda waktu. */
const MAX_NAME_ATTEMPTS = 20;

/** `Laporan.pdf` -> `Laporan (2).pdf`; ekstensi dipertahankan. */
export function numberedFileName(name: string, n: number): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? `${name.slice(0, dot)} (${n})${name.slice(dot)}` : `${name} (${n})`;
}

export interface GoogleDriveEvidenceStorageDeps {
  connections: IGoogleDriveConnectionRepository;
  oauth: GoogleOAuthClient;
  drive: GoogleDriveClient;
  cipher: TokenCipher;
  tokenCache?: AccessTokenCache;
  now?: () => number;
}

export class GoogleDriveEvidenceStorage implements EvidenceStorage {
  private readonly tokenCache: AccessTokenCache;
  private readonly now: () => number;

  constructor(private readonly deps: GoogleDriveEvidenceStorageDeps) {
    this.tokenCache = deps.tokenCache ?? sharedAccessTokenCache;
    this.now = deps.now ?? Date.now;
  }

  private async activeConnection(pegawaiId: string): Promise<GoogleDriveConnectionRecord> {
    const connection = await this.deps.connections.findActiveByPegawai(pegawaiId);
    if (!connection || !connection.refreshTokenEncrypted) {
      throw new EvidenceStorageError('NOT_CONNECTED', 'Google Drive belum terhubung');
    }
    if (connection.status !== 'ACTIVE') {
      throw new EvidenceStorageError('RECONNECT_REQUIRED', 'Koneksi Google Drive perlu disambungkan ulang');
    }
    return connection;
  }

  private async accessToken(connection: GoogleDriveConnectionRecord): Promise<string> {
    const cached = this.tokenCache.get(connection.id, this.now());
    if (cached) return cached;
    const refreshToken = this.deps.cipher.decrypt(connection.refreshTokenEncrypted ?? '', 'gdrive-refresh-token');
    if (!refreshToken) {
      // Kunci enkripsi berganti atau data rusak: token tidak bisa dipakai lagi.
      await this.deps.connections.markError(connection.id, 'token_unreadable');
      throw new EvidenceStorageError('RECONNECT_REQUIRED', 'Token Google Drive tidak dapat dibaca');
    }
    try {
      const fresh = await this.deps.oauth.refreshAccessToken(refreshToken);
      this.tokenCache.set(connection.id, fresh.accessToken, this.now() + fresh.expiresInSeconds * 1000);
      return fresh.accessToken;
    } catch (error) {
      if (error instanceof GoogleOAuthError && error.code === 'invalid_grant') {
        await this.deps.connections.markError(connection.id, 'invalid_grant');
        throw new EvidenceStorageError('RECONNECT_REQUIRED', 'Izin Google Drive dicabut atau kedaluwarsa');
      }
      throw new EvidenceStorageError('UPSTREAM_ERROR', 'Token Google Drive gagal diperbarui');
    }
  }

  private async rootFolder(connection: GoogleDriveConnectionRecord, accessToken: string): Promise<string> {
    const { drive, connections } = this.deps;
    if (connection.rootFolderId && (await drive.folderExists(accessToken, connection.rootFolderId))) {
      return connection.rootFolderId;
    }
    // Folder induk dihapus pegawai atau belum pernah dibuat: buat baru dan ingat id-nya.
    const id = await drive.createFolder(accessToken, DRIVE_ROOT_FOLDER_NAME, null);
    await connections.setRootFolder(connection.id, id);
    return id;
  }

  async store(input: { pegawaiId: string; file: EvidenceFile; folderPath: string[] }): Promise<StoredEvidence> {
    const connection = await this.activeConnection(input.pegawaiId);
    const accessToken = await this.accessToken(connection);
    const { drive } = this.deps;
    try {
      let parentId = await this.rootFolder(connection, accessToken);
      for (const rawName of input.folderPath) {
        const name = sanitizeFolderName(rawName);
        parentId = (await drive.findFolder(accessToken, name, parentId)) ?? (await drive.createFolder(accessToken, name, parentId));
      }
      const name = await this.availableName(accessToken, input.file.fileName, parentId);
      const file = await drive.uploadFile(accessToken, {
        name,
        mimeType: input.file.mimeType,
        parentId,
        bytes: input.file.bytes,
      });
      try {
        await drive.shareAnyoneReader(accessToken, file.id);
      } catch (error) {
        // Berkas yang tidak bisa dibuka peninjau tidak berguna sebagai bukti; hapus lagi.
        await drive.deleteFile(accessToken, file.id).catch(() => undefined);
        throw error;
      }
      return { fileId: file.id, webViewLink: file.webViewLink };
    } catch (error) {
      if (error instanceof EvidenceStorageError) throw error;
      this.tokenCache.delete(connection.id);
      throw new EvidenceStorageError('UPSTREAM_ERROR', 'Google Drive menolak unggahan');
    }
  }

  /** Drive mengizinkan nama kembar; Kinara memberi nomor agar bukti mudah dibedakan. */
  private async availableName(accessToken: string, fileName: string, parentId: string): Promise<string> {
    if (!(await this.deps.drive.fileNameTaken(accessToken, fileName, parentId))) return fileName;
    for (let n = 2; n <= MAX_NAME_ATTEMPTS; n += 1) {
      const candidate = numberedFileName(fileName, n);
      if (!(await this.deps.drive.fileNameTaken(accessToken, candidate, parentId))) return candidate;
    }
    return numberedFileName(fileName, this.now());
  }

  async remove(input: { pegawaiId: string; fileId: string }): Promise<void> {
    const connection = await this.activeConnection(input.pegawaiId);
    const accessToken = await this.accessToken(connection);
    await this.deps.drive.deleteFile(accessToken, input.fileId);
  }
}
