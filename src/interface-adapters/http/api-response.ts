import { NextResponse } from "next/server";

type Meta = Record<string, unknown>;

export function ok<T>(data: T, meta?: Meta): NextResponse {
  return NextResponse.json(meta ? { success: true, data, ...meta } : { success: true, data });
}

export function created<T>(data: T): NextResponse {
  return NextResponse.json({ success: true, data }, { status: 201 });
}

export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}
