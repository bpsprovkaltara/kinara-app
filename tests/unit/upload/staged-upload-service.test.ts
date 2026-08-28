import { describe, expect, it, vi } from "vitest";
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
    const db = { stagedUpload: {
      findMany: vi.fn().mockResolvedValue([
        { id: "one", storedPath: "staged/p/a.pdf" },
        { id: "bad", storedPath: "../outside" },
      ]),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    } };
    const unlink = vi.fn().mockResolvedValue(undefined);
    await expect(cleanupOrphanedUploads(db as never, "/uploads", new Date(), unlink)).resolves.toEqual({ deleted: 2 });
    // Delete per-row dengan guard claimedAt: null (bukan satu bulk id-in).
    expect(db.stagedUpload.deleteMany).toHaveBeenCalledTimes(2);
    expect(db.stagedUpload.deleteMany).toHaveBeenCalledWith({ where: { id: "one", claimedAt: null } });
    expect(db.stagedUpload.deleteMany).toHaveBeenCalledWith({ where: { id: "bad", claimedAt: null } });
    // Row valid di-unlink; row path-traversal ditahan oleh resolveContainedUploadPath.
    expect(unlink).toHaveBeenCalledTimes(1);
  });

  it("tidak menghapus file yang di-claim antara findMany dan deleteMany (race)", async () => {
    // Row ditemukan unclaimed, lalu di-claim tepat sebelum deleteMany →
    // deleteMany mengembalikan count 0 → file TIDAK boleh di-unlink.
    const db = { stagedUpload: {
      findMany: vi.fn().mockResolvedValue([{ id: "one", storedPath: "staged/p/a.pdf" }]),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    } };
    const unlink = vi.fn().mockResolvedValue(undefined);
    await expect(cleanupOrphanedUploads(db as never, "/uploads", new Date(), unlink)).resolves.toEqual({ deleted: 0 });
    expect(unlink).not.toHaveBeenCalled();
  });
});
