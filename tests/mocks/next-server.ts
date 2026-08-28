/**
 * Minimal next/server stub for Vitest route-handler tests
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

  async text() {
    return this.bodyText ?? '';
  }
}

export class NextResponse {
  status: number;
  /** Header response disimpan agar test dapat meng-assert `Retry-After`, `Cache-Control`, dll. */
  headers: Headers;
  private payload: unknown;

  constructor(
    body: unknown,
    init?: { status?: number; headers?: Record<string, string> | Headers },
  ) {
    this.payload = body;
    this.status = init?.status ?? 200;
    this.headers = new Headers(init?.headers);
  }

  static json(
    body: unknown,
    init?: { status?: number; headers?: Record<string, string> | Headers },
  ) {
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
