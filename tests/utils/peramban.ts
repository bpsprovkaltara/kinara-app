/**
 * Peramban tiruan untuk batas HTTP autentikasi: setiap permintaan melewati `authMiddleware` asli
 * lalu handler Auth.js atau route handler asli, dengan toples cookie sendiri. Impor berkas ini sebelum modul aplikasi:
 * `next/server` dikembalikan ke aslinya dan `next/headers` membaca permintaan terakhir.
 */
import { mock } from 'bun:test';
import { NextRequest } from 'next/dist/server/web/spec-extension/request';
import { NextResponse } from 'next/dist/server/web/spec-extension/response';

export const ORIGIN = 'http://localhost:3000';

let headerPermintaan = new Headers();
mock.module('next/server', () => ({ NextRequest, NextResponse, after: (kerja: () => unknown) => kerja() }));
/** Cookie yang ditulis route handler lewat `cookies()`; Next.js menggabungkannya ke respons. */
let cookieBalasan = new NextResponse();
mock.module('next/headers', () => ({
  headers: async () => headerPermintaan,
  cookies: async () => {
    const permintaan = new NextRequest(ORIGIN, { headers: headerPermintaan }).cookies;
    return {
      get: (nama: string) => permintaan.get(nama),
      getAll: () => permintaan.getAll(),
      has: (nama: string) => permintaan.has(nama),
      set: (...isi: Parameters<NextResponse['cookies']['set']>) => cookieBalasan.cookies.set(...isi),
    };
  },
}));

type Penangan = (req: NextRequest) => Response | Promise<Response>;
/** `rute`: route handler GET lain menurut path-nya. */
export type Aplikasi = { proxy: Penangan; GET: Penangan; POST: Penangan; rute: Record<string, Penangan> };
type Permintaan = { method?: string; body?: URLSearchParams | string; headers?: Record<string, string> };

/** Pasang header yang dibaca `auth()` lewat `next/headers`. */
export function pasangHeader(isi: Record<string, string>): void {
  headerPermintaan = new Headers({ host: 'localhost:3000', 'x-forwarded-proto': 'http', ...isi });
}

export class Peramban {
  private readonly toples = new Map<string, { nilai: string; habis: number }>();

  constructor(private readonly app: Aplikasi) {}

  cookie(): string {
    return [...this.toples]
      .filter(([, c]) => c.habis > Date.now())
      .map(([nama, c]) => `${nama}=${c.nilai}`)
      .join('; ');
  }

  /** Cookie `state`/PKCE Auth.js habis masa berlakunya. */
  habiskanState(): void {
    for (const nama of this.toples.keys()) if (/authjs\.(state|pkce)/.test(nama)) this.toples.delete(nama);
  }

  private simpan(res: Response): void {
    for (const baris of res.headers.getSetCookie()) {
      const [pasangan, ...atribut] = baris.split('; ');
      const batas = pasangan.indexOf('=');
      const attr = (nama: string) =>
        atribut.find((a) => a.toLowerCase().startsWith(`${nama}=`))?.slice(nama.length + 1);
      const umur = attr('max-age');
      const kedaluwarsa = attr('expires');
      this.toples.set(pasangan.slice(0, batas), {
        nilai: pasangan.slice(batas + 1),
        habis: umur ? Date.now() + Number(umur) * 1000 : kedaluwarsa ? Date.parse(kedaluwarsa) : Infinity,
      });
    }
  }

  /** Satu permintaan tanpa mengikuti pengalihan. `null` = proxy meneruskan ke halaman atau route. */
  async minta(path: string, init: Permintaan = {}): Promise<Response | null> {
    const buat = () =>
      new NextRequest(new URL(path, ORIGIN), {
        ...init,
        headers: {
          cookie: this.cookie(),
          'sec-fetch-site': 'same-origin',
          'content-type': typeof init.body === 'string' ? 'application/json' : 'application/x-www-form-urlencoded',
          ...init.headers,
        },
      });
    const { pathname } = new URL(path, ORIGIN);
    // Matcher `src/proxy.ts` tidak mencakup API.
    if (!pathname.startsWith('/api/')) {
      const gerbang = await this.app.proxy(buat());
      this.simpan(gerbang);
      if (!gerbang.headers.has('x-middleware-next')) return gerbang;
    }
    pasangHeader({ cookie: this.cookie() });
    const auth = pathname.startsWith('/api/auth/') && (init.method === 'POST' ? this.app.POST : this.app.GET);
    const penangan = auth || this.app.rute[pathname];
    if (!penangan) return null;
    cookieBalasan = new NextResponse();
    const res = await penangan(buat());
    this.simpan(cookieBalasan);
    this.simpan(res);
    return res;
  }

  /** Isi `/api/auth/session` seperti yang dibaca JavaScript klien. */
  async sesi() {
    return (await this.minta('/api/auth/session'))!.json();
  }

  /** `useSession().update(data)` di klien. */
  async perbaruiSesi(data: Record<string, unknown>) {
    const { csrfToken } = await (await this.minta('/api/auth/csrf'))!.json();
    const body = JSON.stringify({ csrfToken, data });
    return (await this.minta('/api/auth/session', { method: 'POST', body }))!.json();
  }

  async kirim(path: string, isi: Record<string, string>): Promise<Response> {
    const { csrfToken } = await (await this.minta('/api/auth/csrf'))!.json();
    return (await this.minta(path, { method: 'POST', body: new URLSearchParams({ csrfToken, ...isi }) }))!;
  }
}

/** Path + query tujuan pengalihan. */
export function tujuan(res: Response | null): string {
  const url = new URL(res?.headers.get('location') ?? '', ORIGIN);
  return url.origin === ORIGIN ? url.pathname + url.search : url.href;
}
