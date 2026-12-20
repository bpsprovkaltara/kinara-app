/**
 * Modul: API: /api/v1/upload
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { writeFile, mkdir, unlink } from "fs/promises";
import {
  UPLOAD_ALLOWED_MIME_TYPES,
  UPLOAD_MAX_SIZE_BYTES,
} from "@/shared/constants/upload.constants";
import { requirePegawaiId } from "@/interface-adapters/http/session";
import {
  buildStoredUploadPath,
  detectUploadType,
  resolveContainedUploadPath,
} from "@/infrastructure/uploads/upload-security";
import { prisma } from "@/infrastructure/database/prisma/client";
import { assertUploadQuota } from "@/infrastructure/uploads/staged-upload-service";

/** POST — Membuat resource. */
export async function POST(req: NextRequest) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pegawaiId = requirePegawaiId(session);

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

  const buffer = Buffer.from(await file.arrayBuffer());
  const detectedType = detectUploadType(buffer, file.type);
  if (!detectedType) {
    return NextResponse.json({ error: "Isi file tidak sesuai format yang didukung." }, { status: 400 });
  }

  const uploadDir = process.env.UPLOAD_DIR || "./uploads";
  try {
    await assertUploadQuota(prisma, pegawaiId, file.size);
  } catch {
    return NextResponse.json({ error: "Kuota upload pengguna terlampaui." }, { status: 413 });
  }
  const fileName = buildStoredUploadPath(pegawaiId, detectedType.extension);
  const filePath = resolveContainedUploadPath(uploadDir, fileName);
  await mkdir(filePath.slice(0, filePath.lastIndexOf("/")), { recursive: true });
  await writeFile(filePath, buffer);
  try {
    await prisma.stagedUpload.create({
      data: {
        pegawaiId,
        storedPath: fileName,
        originalFileName: file.name.slice(0, 255),
        mimeType: detectedType.mimeType,
        sizeBytes: BigInt(file.size),
      },
    });
  } catch (error) {
    await unlink(filePath).catch(() => undefined);
    throw error;
  }

  return NextResponse.json({
    success: true,
    filePath: fileName,
    fileName: file.name,
    mimeType: detectedType.mimeType,
    sizeBytes: file.size,
  });
}
