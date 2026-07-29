/**
 * Modul: keamanan penyimpanan upload.
 * Tanggung jawab: validasi signature file dan containment path server-side.
 */

import { resolve, sep } from "path";
import { randomUUID } from "crypto";

export interface DetectedUploadType {
  extension: string;
  mimeType: string;
}

const signatures: ReadonlyArray<{
  bytes: readonly number[];
  type: DetectedUploadType;
}> = [
  { bytes: [0x25, 0x50, 0x44, 0x46], type: { extension: ".pdf", mimeType: "application/pdf" } },
  { bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], type: { extension: ".png", mimeType: "image/png" } },
  { bytes: [0xff, 0xd8, 0xff], type: { extension: ".jpg", mimeType: "image/jpeg" } },
];

const officeMimeTypes: Readonly<Record<string, DetectedUploadType>> = {
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    extension: ".docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    extension: ".xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
};

/** Mendeteksi tipe file dari signature; container ZIP hanya diterima untuk MIME Office. */
export function detectUploadType(buffer: Buffer, claimedMimeType?: string): DetectedUploadType | null {
  const matched = signatures.find(({ bytes }) =>
    bytes.every((byte, index) => buffer[index] === byte),
  );
  if (matched) return { ...matched.type };

  const isZip = [0x50, 0x4b, 0x03, 0x04].every((byte, index) => buffer[index] === byte);
  if (isZip && claimedMimeType && officeMimeTypes[claimedMimeType]) {
    return { ...officeMimeTypes[claimedMimeType] };
  }

  const isOle = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every(
    (byte, index) => buffer[index] === byte,
  );
  if (isOle && claimedMimeType === "application/msword") {
    return { extension: ".doc", mimeType: "application/msword" };
  }
  if (isOle && claimedMimeType === "application/vnd.ms-excel") {
    return { extension: ".xls", mimeType: "application/vnd.ms-excel" };
  }

  const container = buffer.subarray(4, 12).toString("ascii");
  if (container.includes("ftyp") && claimedMimeType === "video/mp4") {
    return { extension: ".mp4", mimeType: "video/mp4" };
  }
  if (buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) && claimedMimeType === "video/webm") {
    return { extension: ".webm", mimeType: "video/webm" };
  }

  return null;
}

/** Membuat nama file opaque dan mengikat staging pada identitas pengunggah. */
export function buildStoredUploadPath(
  pegawaiId: string,
  extension: string,
  id: string = randomUUID(),
): string {
  const safePegawaiId = pegawaiId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `staged/${safePegawaiId}/${id}${extension}`;
}

/** Menghasilkan absolute path yang dipastikan tetap berada di dalam upload root. */
export function resolveContainedUploadPath(uploadDir: string, storedPath: string): string {
  if (!storedPath || storedPath.includes("\0") || storedPath.startsWith("/") || storedPath.startsWith("\\")) {
    throw new Error("Invalid upload path");
  }

  const root = resolve(uploadDir);
  const candidate = resolve(root, storedPath);
  if (candidate !== root && !candidate.startsWith(`${root}${sep}`)) {
    throw new Error("Invalid upload path");
  }
  return candidate;
}

/** Memastikan staged path hanya dapat dipakai oleh pegawai yang mengunggahnya. */
export function isUploadOwnedBy(storedPath: string, pegawaiId: string): boolean {
  return storedPath.startsWith(`${buildStoredUploadPath(pegawaiId, "", "")}`);
}
