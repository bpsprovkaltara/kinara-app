/**
 * Modul: HTTP adapter: with-error-mapping.ts
 * Tanggung jawab: Mapping error/response HTTP untuk route API.
 */

import { NextResponse } from "next/server";
import { mapErrorToHttp } from "@/interface-adapters/http/map-error-to-http";

type Handler = () => Promise<NextResponse>;

/** Adapter HTTP: withErrorMapping. */
export async function withErrorMapping(handler: Handler): Promise<NextResponse> {
  try {
    return await handler();
  } catch (error) {
    return mapErrorToHttp(error);
  }
}
