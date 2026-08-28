/**
 * Modul: API: /api/v1/upload
 * Tanggung jawab: Route handler REST; auth + validasi file + kuota staged upload.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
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
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

/** POST — Membuat resource. */
export async function POST(req: NextRequest) {
  // Semua pesan error 4xx (Unauthorized/File tidak ditemukan/format/ukuran/
  // isi/kuota 413) adalah kontrak snapshot plan 009 dan kontrak klien mobile
  // — dipertahankan manual di dalam wrapper; multipart tidak divalidasi Zod.
  return withErrorMapping(async () => {
    const session = await auth();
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
    const fileName = buildStoredUploadPath(pegawaiId, detectedType.extension);
    const filePath = resolveContainedUploadPath(uploadDir, fileName);

    // Cek kuota dan insert row staged upload dijalankan dalam satu transaksi
    // (check-and-claim atomik). Tanpa ini, dua upload paralel bisa sama-sama
    // lolos cek kuota lalu insert melebihi UPLOAD_QUOTA_BYTES (TOCTOU).
    // Catatan: transaksi READ COMMITTED saja tidak menserialisasi aggregate+insert,
    // sehingga pg_advisory_xact_lock per-pegawai dipakai untuk menjamin hanya satu
    // upload per pegawai yang menjalankan cek+insert pada satu waktu. Lock bersifat
    // transaction-scoped — otomatis dilepas saat commit/rollback.
    try {
      await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(
          'SELECT pg_advisory_xact_lock(hashtext($1::text)::bigint)',
          pegawaiId,
        );
        await assertUploadQuota(tx, pegawaiId, file.size);
        await tx.stagedUpload.create({
          data: {
            pegawaiId,
            storedPath: fileName,
            originalFileName: file.name.slice(0, 255),
            mimeType: detectedType.mimeType,
            sizeBytes: BigInt(file.size),
          },
        });
      });
    } catch (error) {
      // Pertahankan pesan 413 kuota persis; error lain diteruskan (belum ada
      // file ditulis, tidak ada yang dibersihkan).
      if (error instanceof Error && error.message.includes("Kuota upload")) {
        return NextResponse.json({ error: "Kuota upload pengguna terlampaui." }, { status: 413 });
      }
      throw error;
    }

    // Tulis file ke disk setelah row ter-commit. Bila write gagal, hapus file
    // parsial dan row yang barusan di-insert agar tidak menjadi orphan.
    try {
      await mkdir(filePath.slice(0, filePath.lastIndexOf("/")), { recursive: true });
      await writeFile(filePath, buffer);
    } catch (error) {
      await unlink(filePath).catch(() => undefined);
      await prisma.stagedUpload.deleteMany({ where: { storedPath: fileName } }).catch(() => undefined);
      throw error;
    }

    // filePath di ROOT (bukan envelope data) — kontrak klien mobile.
    return NextResponse.json({
      success: true,
      filePath: fileName,
      fileName: file.name,
      mimeType: detectedType.mimeType,
      sizeBytes: file.size,
    });
  });
}
