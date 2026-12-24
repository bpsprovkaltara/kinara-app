/**
 * Modul: Store Prisma + berkas lokal untuk lampiran yang dipindah ke Google Drive.
 * Tanggung jawab: Baca staged upload, tentukan folder periode/tim, dan buat lampiran GDRIVE
 *   sambil menghabiskan staged upload dalam satu transaksi (tanpa panggilan jaringan).
 */

import { readFile, unlink } from 'node:fs/promises';
import { AktivitasLampiran } from '@/core/entities/AktivitasLampiran';
import { AuthorizationError } from '@/core/errors/domain-error';
import type {
  CreateExternalLampiranInput,
  IDriveLampiranStore,
  StagedEvidenceFile,
} from '@/core/repositories/IDriveLampiranStore';
import { JenisBahan, PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { resolveContainedUploadPath } from './upload-security';

type Db = Pick<PrismaClient, 'stagedUpload' | 'aktivitas' | 'aktivitasLampiran' | '$transaction'>;

export const UNLINKED_FOLDER_NAME = 'Tanpa tim';

export class PrismaDriveLampiranStore implements IDriveLampiranStore {
  constructor(
    private readonly prisma: Db,
    private readonly uploadDir: string = process.env.UPLOAD_DIR || './uploads',
  ) {}

  async loadStagedFile(storedPath: string, pegawaiId: string): Promise<StagedEvidenceFile | null> {
    const staged = await this.prisma.stagedUpload.findUnique({ where: { storedPath } });
    if (!staged || staged.pegawaiId !== pegawaiId || staged.claimedAt) return null;
    let bytes: Buffer;
    try {
      bytes = await readFile(resolveContainedUploadPath(this.uploadDir, staged.storedPath));
    } catch {
      return null;
    }
    return {
      storedPath: staged.storedPath,
      originalFileName: staged.originalFileName,
      mimeType: staged.mimeType,
      sizeBytes: staged.sizeBytes,
      bytes: new Uint8Array(bytes),
    };
  }

  async resolveLocation(aktivitasId: string) {
    const row = await this.prisma.aktivitas.findUnique({
      where: { id: aktivitasId },
      select: {
        code: true,
        rkAnggota: {
          select: {
            proyek: {
              select: {
                rkKetua: {
                  select: {
                    iku: { select: { periode: { select: { name: true } } } },
                    tim: { select: { name: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    const rkKetua = row?.rkAnggota?.proyek?.rkKetua;
    const folderPath = rkKetua
      ? [rkKetua.iku.periode.name, rkKetua.tim.name]
      : [UNLINKED_FOLDER_NAME];
    return { folderPath, fileNamePrefix: row?.code ?? null };
  }

  async createConsumingStaged(input: CreateExternalLampiranInput): Promise<AktivitasLampiran> {
    const row = await this.prisma.$transaction(async (tx) => {
      const lampiran = await tx.aktivitasLampiran.create({
        data: {
          aktivitasId: input.aktivitasId,
          jenis: input.jenis as JenisBahan,
          judul: input.judul,
          url: input.url,
          filePath: null,
          originalFileName: input.originalFileName,
          mimeType: input.mimeType,
          sizeBytes: input.sizeBytes,
          uploadedById: input.pegawaiId,
          storage: 'GDRIVE',
          driveFileId: input.driveFileId,
          driveOwnerPegawaiId: input.pegawaiId,
          status: 'PENDING',
        },
      });
      // Staged upload sekali pakai: hapus baris (berkas tidak lagi disimpan lokal, kuota bebas).
      const consumed = await tx.stagedUpload.deleteMany({
        where: { storedPath: input.stagedPath, pegawaiId: input.pegawaiId, claimedAt: null },
      });
      if (consumed.count !== 1) throw new AuthorizationError('Staged upload tidak tersedia');
      return lampiran;
    });
    return new AktivitasLampiran(row);
  }

  async deleteStagedFile(storedPath: string): Promise<void> {
    await unlink(resolveContainedUploadPath(this.uploadDir, storedPath));
  }
}
