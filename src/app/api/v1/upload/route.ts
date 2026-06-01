/**
 * Modul: API: /api/v1/upload
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { writeFile, mkdir } from "fs/promises";
import { join, extname } from "path";
import { randomUUID } from "crypto";
import {
  UPLOAD_ALLOWED_MIME_TYPES,
  UPLOAD_MAX_SIZE_BYTES,
} from "@/shared/constants/upload.constants";

/** POST — Membuat resource. */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "File tidak ditemukan" }, { status: 400 });
  }

  if (!UPLOAD_ALLOWED_MIME_TYPES.includes(file.type as (typeof UPLOAD_ALLOWED_MIME_TYPES)[number])) {
    return NextResponse.json(
      { error: "Format file tidak didukung. Gunakan PDF, Word, Excel, PNG, JPEG, atau MP4." },
      { status: 400 }
    );
  }

  if (file.size > UPLOAD_MAX_SIZE_BYTES) {
    return NextResponse.json(
      { error: "Ukuran file maksimal 10MB." },
      { status: 400 }
    );
  }

  const uploadDir = process.env.UPLOAD_DIR || "./uploads";
  await mkdir(uploadDir, { recursive: true });

  const ext = extname(file.name);
  const fileName = `${randomUUID()}${ext}`;
  const filePath = join(uploadDir, fileName);

  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(filePath, buffer);

  return NextResponse.json({
    success: true,
    filePath: fileName,
    fileName: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
  });
}
