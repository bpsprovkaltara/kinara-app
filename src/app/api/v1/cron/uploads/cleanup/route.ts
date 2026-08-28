import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { isValidCronSecret } from "@/interface-adapters/http/cron-auth";
import { cleanupOrphanedUploads } from "@/infrastructure/uploads/staged-upload-service";
import { ok } from "@/interface-adapters/http/api-response";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

/** POST — Hapus staged upload yang tidak diklaim setelah 24 jam. */
export async function POST(request: NextRequest) {
  // Gate cron WAJIB fail-closed sebelum wrapper — tanpa secret valid tidak
  // ada eksekusi cleanup apa pun.
  if (!isValidCronSecret(request.headers.get("x-cron-secret"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return withErrorMapping(async () => {
    const result = await cleanupOrphanedUploads(prisma, process.env.UPLOAD_DIR || "./uploads");
    return ok(result);
  });
}
