/**
 * Modul: API: /api/v1/uploads/[...path]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { readFile } from "fs/promises";
import { extname } from "path";
import { getPegawaiIdFromSession } from "@/interface-adapters/http/session";
import {
  isUploadOwnedBy,
  resolveContainedUploadPath,
} from "@/infrastructure/uploads/upload-security";
import { prisma } from "@/infrastructure/database/prisma/client";
import { canSeeBahan } from "@/application/policies/access-bahan-policy";
import { evaluateAktivitasAccessPolicy } from "@/application/policies/access-aktivitas-policy";

const CONTENT_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

/** Form menjanjikan bahan UNIT hanya terlihat anggota unit kerja, jadi berkasnya dibatasi ke unit yang sama. */
async function canReadBahanFile(filePath: string, pegawaiId: string, unitKerjaId?: string) {
  const bahan = await prisma.bahan.findMany({
    where: { filePath, deletedAt: null },
    select: { scope: true, createdById: true, unitKerjaId: true },
  });
  const visible = bahan.filter((item) => item.unitKerjaId === unitKerjaId && canSeeBahan(pegawaiId, item));
  if (!visible.length) return false;
  if (visible.some((item) => item.createdById && isUploadOwnedBy(filePath, item.createdById))) return true;
  const staged = await prisma.stagedUpload.findUnique({
    where: { storedPath: filePath },
    select: { claimedAt: true, lampiranId: true },
  });
  return !!staged?.claimedAt && staged.lampiranId === null;
}

/** GET — Detail satu resource. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { path } = await params;
  const fileName = path.join("/");

  const uploadDir = process.env.UPLOAD_DIR || "./uploads";

  try {
    const lampiran = await prisma.aktivitasLampiran.findFirst({
      where: { filePath: fileName, deletedAt: null },
      select: { aktivitasId: true },
    });
    const canRead = lampiran
      ? (await evaluateAktivitasAccessPolicy(prisma, pegawaiId, lampiran.aktivitasId)).allowed
      : isUploadOwnedBy(fileName, pegawaiId) || await canReadBahanFile(fileName, pegawaiId, session.user?.pegawai?.unitKerja?.id);
    if (!canRead) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const filePath = resolveContainedUploadPath(uploadDir, fileName);
    const buffer = await readFile(filePath);
    const ext = extname(fileName).toLowerCase();
    const contentType = CONTENT_TYPES[ext] || "application/octet-stream";

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${fileName.split("/").at(-1)}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
  }
}
