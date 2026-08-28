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
import { evaluateAktivitasAccessPolicy } from "@/application/policies/access-aktivitas-policy";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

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

/** GET — Detail satu resource. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  // Body 401/403/404 polos adalah kontrak snapshot plan 009 — dipertahankan
  // manual di dalam wrapper V2.
  return withErrorMapping(async () => {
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
      const canReadAttached = lampiran
        ? (await evaluateAktivitasAccessPolicy(prisma, pegawaiId, lampiran.aktivitasId)).allowed
        : false;
      const canReadStaged = !lampiran && isUploadOwnedBy(fileName, pegawaiId);
      if (!canReadAttached && !canReadStaged) {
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
  });
}
