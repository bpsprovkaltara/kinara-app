/**
 * Modul: readiness probe publik.
 * Tanggung jawab: memastikan proses aplikasi dan PostgreSQL siap menerima trafik.
 */

import { NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";

export const dynamic = "force-dynamic";

/** Mengembalikan status generik tanpa detail koneksi atau exception. */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { status: "ready" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { status: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
