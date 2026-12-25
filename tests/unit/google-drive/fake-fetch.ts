/** Fetch palsu berurutan untuk tes klien Google: setiap panggilan mengambil respons berikutnya. */
export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

export function queueFetch(responses: Array<Response | (() => Response)>) {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: string, init: RequestInit = {}) => {
    calls.push({ url: input, method: init.method ?? 'GET', headers: new Headers(init.headers), body: init.body });
    const next = responses.shift();
    if (!next) throw new Error(`Panggilan fetch tak terduga: ${init.method ?? 'GET'} ${input}`);
    return typeof next === 'function' ? next() : next;
  };
  return { fetchImpl, calls };
}

export function idToken(claims: Record<string, unknown>): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'RS256' })}.${encode(claims)}.sig`;
}
