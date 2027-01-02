import { unlink as unlinkFile } from "node:fs/promises";
import { AuthorizationError } from "@/core/errors/domain-error";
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
  pegawaiId: string | null | undefined,
  lampiranId: string | null,
) {
  const upload = await db.stagedUpload.findUnique({ where: { storedPath } });
  if (!pegawaiId || !upload || upload.pegawaiId !== pegawaiId || upload.claimedAt) {
    throw new AuthorizationError("Staged upload tidak tersedia");
  }
  const claimed = await db.stagedUpload.updateMany({
    where: { id: upload.id, pegawaiId, claimedAt: null },
    data: { claimedAt: new Date(), lampiranId },
  });
  if (claimed.count !== 1) throw new AuthorizationError("Staged upload tidak tersedia");
  return upload;
}

export async function cleanupOrphanedUploads(
  db: UploadDb & Pick<PrismaClient, "bahan">,
  uploadDir: string,
  cutoff: Date = new Date(Date.now() - 24 * 60 * 60 * 1000),
  unlink: (path: string) => Promise<void> = unlinkFile,
): Promise<{ deleted: number }> {
  const rows = await db.stagedUpload.findMany({
    where: { claimedAt: null, createdAt: { lt: cutoff } },
    select: { id: true, storedPath: true },
  });
  if (!rows.length) return { deleted: 0 };
  const bahan = await db.bahan.findMany({
    where: { filePath: { in: rows.map((row) => row.storedPath) } },
    select: { filePath: true },
  });
  const referenced = new Set(bahan.map((item) => item.filePath));
  let deleted = 0;
  for (const row of rows) {
    if (referenced.has(row.storedPath)) continue;
    // Klaim bisa terjadi setelah pemindaian. Hapus berkas hanya jika baris masih bebas.
    const result = await db.stagedUpload.deleteMany({ where: { id: row.id, claimedAt: null } });
    if (!result.count) continue;
    deleted++;
    try {
      await unlink(resolveContainedUploadPath(uploadDir, row.storedPath));
    } catch { /* missing/invalid files must not block database cleanup */ }
  }
  return { deleted };
}
