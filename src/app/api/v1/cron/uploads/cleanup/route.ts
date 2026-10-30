import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { isValidCronSecret } from "@/interface-adapters/http/cron-auth";
import { cleanupOrphanedUploads } from "@/infrastructure/uploads/staged-upload-service";

/** POST — Hapus staged upload yang tidak diklaim setelah 24 jam. */
export async function POST(request: NextRequest) {
  if (!isValidCronSecret(request.headers.get("x-cron-secret"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await cleanupOrphanedUploads(prisma, process.env.UPLOAD_DIR || "./uploads");
  return NextResponse.json({ success: true, data: result });
}
