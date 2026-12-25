/**
 * Minimal next/server stub for route-handler tests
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

  /** Subset `RequestCookies`: baca dari header `cookie`. */
  get cookies() {
    const header = this.headers.get('cookie') ?? '';
    const entries = new Map(
      header.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
        const eq = part.indexOf('=');
        return [part.slice(0, eq), decodeURIComponent(part.slice(eq + 1))] as const;
      }),
    );
    return { get: (name: string) => (entries.has(name) ? { name, value: entries.get(name)! } : undefined) };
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

  static redirect(url: string | URL, status = 307) {
    return new NextResponse(null, { status, headers: { Location: String(url) } });
  }

  /** Subset `ResponseCookies`: tulis header `Set-Cookie` dengan atribut yang dipakai route. */
  get cookies() {
    const headers = this.headers;
    return {
      set(
        name: string,
        value: string,
        options: { path?: string; maxAge?: number; httpOnly?: boolean; secure?: boolean; sameSite?: string } = {},
      ) {
        const parts = [`${name}=${encodeURIComponent(value)}`];
        if (options.path) parts.push(`Path=${options.path}`);
        if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
        if (options.httpOnly) parts.push('HttpOnly');
        if (options.secure) parts.push('Secure');
        if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);
        headers.append('Set-Cookie', parts.join('; '));
      },
    };
  }

  async json() {
    return this.payload;
  }
}

/** Menjalankan callback immediately pada route unit/integration test. */
export function after(callback: () => void | Promise<void>) {
  return callback();
}
