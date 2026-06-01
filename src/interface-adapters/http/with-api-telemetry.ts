/**
 * Modul: HTTP adapter: with-api-telemetry.ts
 * Tanggung jawab: Mapping error/response HTTP untuk route API.
 */

import type { NextRequest, NextResponse } from "next/server";
import type { CacheStatus } from "@/infrastructure/cache/cache-aside";

interface TelemetryResult {
  response: NextResponse;
  cacheStatus?: CacheStatus;
}

interface TelemetryOptions {
  route?: string;
  slowMs?: number;
}

function shouldLog(durationMs: number, slowMs: number): boolean {
  return process.env.API_PROFILE === "true" || durationMs >= slowMs;
}

/** Adapter HTTP: withApiTelemetry. */
export async function withApiTelemetry(
  request: NextRequest,
  handler: () => Promise<TelemetryResult>,
  options: TelemetryOptions = {},
): Promise<NextResponse> {
  const startedAt = performance.now();
  const { response, cacheStatus } = await handler();
  const durationMs = performance.now() - startedAt;
  const roundedDuration = Math.round(durationMs);

  response.headers.set("Server-Timing", `app;dur=${roundedDuration}`);
  if (cacheStatus) {
    response.headers.set("X-Cache", cacheStatus);
  }

  const slowMs = options.slowMs ?? 1000;
  if (shouldLog(durationMs, slowMs)) {
    console.info(
      JSON.stringify({
        event: "api_request",
        route: options.route ?? request.nextUrl.pathname,
        method: request.method,
        status: response.status,
        durationMs: roundedDuration,
        cacheStatus,
      }),
    );
  }

  return response;
}
