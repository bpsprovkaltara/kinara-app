import { describe, expect, it, vi } from "bun:test";
import {
  assertUploadQuota,
  claimStagedUpload,
  cleanupOrphanedUploads,
} from "@/infrastructure/uploads/staged-upload-service";

describe("staged upload service", () => {
  it("rejects a file when the owner quota would be exceeded", async () => {
    const db = { stagedUpload: { aggregate: vi.fn().mockResolvedValue({ _sum: { sizeBytes: 90n } }) } };
    await expect(assertUploadQuota(db as never, "pegawai-1", 11, 100n)).rejects.toThrow("Kuota upload");
  });

  it("claims only an unclaimed upload owned by the caller and trusts persisted metadata", async () => {
    const upload = {
      id: "upload-1", pegawaiId: "pegawai-1", storedPath: "staged/pegawai-1/a.pdf",
      originalFileName: "a.pdf", mimeType: "application/pdf", sizeBytes: 12n, claimedAt: null,
    };
    const db = {
      stagedUpload: {
        findUnique: vi.fn().mockResolvedValue(upload),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    await expect(claimStagedUpload(db as never, upload.storedPath, "pegawai-1", "lampiran-1"))
      .resolves.toEqual(upload);
    expect(db.stagedUpload.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "upload-1", pegawaiId: "pegawai-1", claimedAt: null },
    }));
  });

  it("does not allow another employee to claim an upload", async () => {
    const db = { stagedUpload: { findUnique: vi.fn().mockResolvedValue({ pegawaiId: "pegawai-2", claimedAt: null }) } };
    await expect(claimStagedUpload(db as never, "staged/pegawai-2/a.pdf", "pegawai-1", "lampiran-1"))
      .rejects.toThrow("tidak tersedia");
  });

  it("removes expired unclaimed database rows and files while containing paths", async () => {
    const db = { bahan: { findMany: vi.fn().mockResolvedValue([{ filePath: "staged/p/old.pdf" }]) }, stagedUpload: {
      findMany: vi.fn().mockResolvedValue([
        { id: "one", storedPath: "staged/p/a.pdf" },
        { id: "legacy", storedPath: "staged/p/old.pdf" },
        { id: "claimed", storedPath: "staged/p/claimed.pdf" },
        { id: "bad", storedPath: "../outside" },
      ]),
      deleteMany: vi.fn(async ({ where }) => ({ count: where.id === "claimed" ? 0 : 1 })),
    } };
    const unlink = vi.fn().mockResolvedValue(undefined);
    await expect(cleanupOrphanedUploads(db as never, "/uploads", new Date(), unlink)).resolves.toEqual({ deleted: 2 });
    expect(unlink).toHaveBeenCalledTimes(1);
    expect(unlink).toHaveBeenCalledWith("/uploads/staged/p/a.pdf");
    expect(db.stagedUpload.deleteMany).toHaveBeenCalledTimes(3);
    expect(db.stagedUpload.deleteMany).toHaveBeenCalledWith({ where: { id: "claimed", claimedAt: null } });
  });
});
