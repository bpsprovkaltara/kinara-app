/**
 * Modul: readiness probe publik.
 * Tanggung jawab: memastikan proses aplikasi dan PostgreSQL siap menerima trafik.
 */

import { NextResponse } from "next/server";
import { checkDatabaseReady } from "@/application/composition/health";

/** Mengembalikan status generik tanpa detail koneksi atau exception. */
export async function GET() {
  if (await checkDatabaseReady()) {
    return NextResponse.json(
      { status: "ready" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    { status: "unavailable" },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
