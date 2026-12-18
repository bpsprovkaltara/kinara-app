import { describe, expect, it } from "bun:test";
import {
  buildStoredUploadPath,
  detectUploadType,
  resolveContainedUploadPath,
} from "@/infrastructure/uploads/upload-security";

describe("upload security", () => {
  it("mendeteksi tipe dari magic byte, bukan MIME yang dikirim klien", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    expect(detectUploadType(png)).toEqual({ extension: ".png", mimeType: "image/png" });
    expect(detectUploadType(Buffer.from("not a document"))).toBeNull();
  });

  it("membuat lokasi staging yang terikat pada pegawai", () => {
    const storedPath = buildStoredUploadPath("pegawai-123", ".pdf", "fixed-id");

    expect(storedPath).toBe("staged/pegawai-123/fixed-id.pdf");
  });

  it("menolak traversal dan path di luar direktori upload", () => {
    expect(() => resolveContainedUploadPath("/srv/uploads", "../secret.txt")).toThrow();
    expect(() => resolveContainedUploadPath("/srv/uploads", "/etc/passwd")).toThrow();
    expect(resolveContainedUploadPath("/srv/uploads", "staged/user/file.pdf")).toBe(
      "/srv/uploads/staged/user/file.pdf",
    );
  });
});
