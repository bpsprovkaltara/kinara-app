import { NextResponse } from "next/server";
import { mapErrorToHttp } from "@/interface-adapters/http/map-error-to-http";

type Handler = () => Promise<NextResponse>;

export async function withErrorMapping(handler: Handler): Promise<NextResponse> {
  try {
    return await handler();
  } catch (error) {
    return mapErrorToHttp(error);
  }
}
