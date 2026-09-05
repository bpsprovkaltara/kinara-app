import { unlink as unlinkFile } from "node:fs/promises";
import { JenisBahan, PrismaClient } from "@/infrastructure/database/prisma/generated-client";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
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

/**
 * Men-stage upload baru: cek kuota + insert row dalam SATU transaksi dengan
 * pg_advisory_xact_lock per-pegawai. Tanpa lock, dua upload paralel bisa
 * sama-sama lolos cek kuota lalu insert melebihi UPLOAD_QUOTA_BYTES (TOCTOU);
 * READ COMMITTED saja tidak menserialisasi aggregate+insert.
 * Melebihi kuota melempar Error berpesan "Kuota upload pengguna terlampaui".
 */
export async function stageUpload(
  prisma: PrismaClient,
  input: {
    pegawaiId: string;
    storedPath: string;
    originalFileName: string;
    mimeType: string;
    sizeBytes: number;
  },
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(
      "SELECT pg_advisory_xact_lock(hashtext($1::text)::bigint)",
      input.pegawaiId,
    );
    await assertUploadQuota(tx, input.pegawaiId, input.sizeBytes);
    await tx.stagedUpload.create({
      data: {
        pegawaiId: input.pegawaiId,
        storedPath: input.storedPath,
        originalFileName: input.originalFileName,
        mimeType: input.mimeType,
        sizeBytes: BigInt(input.sizeBytes),
      },
    });
  });
}

/** Hapus row staged upload berdasarkan path (best-effort, untuk cleanup gagal tulis file). */
export async function deleteStagedUploadByPath(
  prisma: PrismaClient,
  storedPath: string,
): Promise<void> {
  await prisma.stagedUpload
    .deleteMany({ where: { storedPath } })
    .catch(() => undefined);
}

/** Cari aktivitas pemilik sebuah file lampiran aktif (deletedAt null); null bila bukan lampiran. */
export async function findLampiranAktivitasIdByPath(
  prisma: PrismaClient,
  filePath: string,
): Promise<string | null> {
  const lampiran = await prisma.aktivitasLampiran.findFirst({
    where: { filePath, deletedAt: null },
    select: { aktivitasId: true },
  });
  return lampiran?.aktivitasId ?? null;
}

/**
 * Klaim staged upload dan buat row AktivitasLampiran secara atomik:
 * claim single-use dicegah race lewat updateMany bersyarat (claimedAt: null).
 * Staged upload milik orang lain / sudah diklaim melempar AuthorizationError.
 */
export async function claimStagedUploadAsLampiran(
  prisma: PrismaClient,
  input: {
    stagedPath: string;
    pegawaiId: string;
    aktivitasId: string;
    jenis: JenisBahan;
    judul: string;
  },
) {
  return prisma.$transaction(async (tx) => {
    const staged = await tx.stagedUpload.findUnique({
      where: { storedPath: input.stagedPath },
    });
    if (!staged || staged.pegawaiId !== input.pegawaiId || staged.claimedAt) {
      throw new AuthorizationError("Staged upload tidak tersedia");
    }
    const created = await tx.aktivitasLampiran.create({
      data: {
        aktivitasId: input.aktivitasId,
        jenis: input.jenis,
        judul: input.judul,
        filePath: staged.storedPath,
        originalFileName: staged.originalFileName,
        mimeType: staged.mimeType,
        sizeBytes: staged.sizeBytes,
        uploadedById: input.pegawaiId,
        status: "PENDING",
      },
    });
    const claim = await tx.stagedUpload.updateMany({
      where: { id: staged.id, pegawaiId: input.pegawaiId, claimedAt: null },
      data: { claimedAt: new Date(), lampiranId: created.id },
    });
    if (claim.count !== 1) {
      throw new AuthorizationError("Staged upload tidak tersedia");
    }
    return created;
  });
}
