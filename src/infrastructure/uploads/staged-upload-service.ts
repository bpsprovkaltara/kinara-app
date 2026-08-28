import { unlink as unlinkFile } from "node:fs/promises";
import { PrismaClient } from "@/infrastructure/database/prisma/generated-client";
import { resolveContainedUploadPath } from "./upload-security";

type UploadDb = Pick<PrismaClient, "stagedUpload">;
export const DEFAULT_UPLOAD_QUOTA_BYTES = BigInt(100 * 1024 * 1024);

export async function assertUploadQuota(
  db: UploadDb,
  pegawaiId: string,
  incomingBytes: number,
  quotaBytes = BigInt(process.env.UPLOAD_QUOTA_BYTES ?? DEFAULT_UPLOAD_QUOTA_BYTES),
): Promise<void> {
  const usage = await db.stagedUpload.aggregate({
    where: { pegawaiId },
    _sum: { sizeBytes: true },
  });
  if ((usage._sum.sizeBytes ?? BigInt(0)) + BigInt(incomingBytes) > quotaBytes) {
    throw new Error("Kuota upload pengguna terlampaui");
  }
}

export async function claimStagedUpload(
  db: UploadDb,
  storedPath: string,
  pegawaiId: string,
  lampiranId: string,
) {
  const upload = await db.stagedUpload.findUnique({ where: { storedPath } });
  if (!upload || upload.pegawaiId !== pegawaiId || upload.claimedAt) {
    throw new Error("Staged upload tidak tersedia");
  }
  const claimed = await db.stagedUpload.updateMany({
    where: { id: upload.id, pegawaiId, claimedAt: null },
    data: { claimedAt: new Date(), lampiranId },
  });
  if (claimed.count !== 1) throw new Error("Staged upload tidak tersedia");
  return upload;
}

export async function cleanupOrphanedUploads(
  db: UploadDb,
  uploadDir: string,
  cutoff: Date = new Date(Date.now() - 24 * 60 * 60 * 1000),
  unlink: (path: string) => Promise<void> = unlinkFile,
): Promise<{ deleted: number }> {
  const rows = await db.stagedUpload.findMany({
    where: { claimedAt: null, createdAt: { lt: cutoff } },
    select: { id: true, storedPath: true },
  });
  let deleted = 0;
  for (const row of rows) {
    // Hapus row secara kondisional (claimedAt: null) = guard atomik. Bila row
    // di-claim antara findMany dan deleteMany, count === 0 dan file TIDAK
    // di-unlink — mencegah lampiran yang baru diklaim menjadi 404 permanen.
    const res = await db.stagedUpload.deleteMany({ where: { id: row.id, claimedAt: null } });
    if (res.count === 1) {
      deleted += 1;
      try {
        await unlink(resolveContainedUploadPath(uploadDir, row.storedPath));
      } catch { /* file hilang/tidak valid tidak boleh menggagalkan cleanup DB */ }
    }
  }
  return { deleted };
}
