/**
 * Minimal next/server stub for route-handler tests (preloaded by tests/setup.ts)
 */
export class NextRequest {
  url: string;
  method: string;
  headers: Headers;
  private bodyText?: string;

  constructor(
    url: string,
    init?: { method?: string; body?: string; headers?: Record<string, string> },
  ) {
    this.url = url;
    this.method = init?.method ?? 'GET';
    this.headers = new Headers(init?.headers);
    this.bodyText = init?.body;
  }

  get nextUrl() {
    return new URL(this.url);
  }

  async json() {
    return JSON.parse(this.bodyText ?? '{}');
  }
}

export class NextResponse {
  status: number;
  // Route dengan withApiTelemetry menulis Server-Timing/X-Cache ke header.
  headers: Headers;
  private payload: unknown;

  constructor(body: unknown, init?: { status?: number; headers?: HeadersInit }) {
    this.payload = body;
    this.status = init?.status ?? 200;
    this.headers = new Headers(init?.headers);
  }

  static json(body: unknown, init?: { status?: number; headers?: HeadersInit }) {
    return new NextResponse(body, init);
  }

  async json() {
    return this.payload;
  }
}

/** Menjalankan callback immediately pada route unit/integration test. */
export function after(callback: () => void | Promise<void>) {
  return callback();
}
