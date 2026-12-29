/**
 * Modul: Penghapus berkas bukti dukung
 * Tanggung jawab: Menghapus berkas dari Google Drive pemiliknya atau dari UPLOAD_DIR.
 */

import { unlink } from 'node:fs/promises';
import type { EvidenceFileLocation, EvidenceFileRemover } from '@/core/ports/EvidenceFileRemover';
import type { EvidenceStorage } from '@/core/ports/EvidenceStorage';
import { resolveContainedUploadPath } from './upload-security';

export class StoredEvidenceFileRemover implements EvidenceFileRemover {
  constructor(
    /** `null` bila integrasi Google Drive mati. */
    private readonly drive: EvidenceStorage | null,
    private readonly uploadDir: string = process.env.UPLOAD_DIR || './uploads',
  ) {}

  async remove(file: EvidenceFileLocation): Promise<void> {
    if (file.storage === 'GDRIVE') {
      if (!this.drive || !file.driveFileId || !file.driveOwnerPegawaiId) {
        throw new Error('Berkas Google Drive tidak bisa dijangkau');
      }
      await this.drive.remove({ pegawaiId: file.driveOwnerPegawaiId, fileId: file.driveFileId });
      return;
    }
    if (!file.filePath) return;
    try {
      await unlink(resolveContainedUploadPath(this.uploadDir, file.filePath));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}
