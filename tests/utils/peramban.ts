/**
 * Peramban tiruan untuk batas HTTP autentikasi: setiap permintaan melewati `authMiddleware` asli
 * lalu handler Auth.js asli, dengan toples cookie sendiri. Impor berkas ini sebelum modul aplikasi:
 * `next/server` dikembalikan ke aslinya dan `next/headers` membaca permintaan terakhir.
 */
import { mock } from 'bun:test';
import { NextRequest } from 'next/dist/server/web/spec-extension/request';
import { NextResponse } from 'next/dist/server/web/spec-extension/response';

export const ORIGIN = 'http://localhost:3000';

let headerPermintaan = new Headers();
mock.module('next/server', () => ({ NextRequest, NextResponse, after: (kerja: () => unknown) => kerja() }));
mock.module('next/headers', () => ({
  headers: async () => headerPermintaan,
  cookies: async () => new NextRequest(ORIGIN, { headers: headerPermintaan }).cookies,
}));

type Penangan = (req: NextRequest) => Response | Promise<Response>;
export type Aplikasi = { proxy: Penangan; GET: Penangan; POST: Penangan };
type Permintaan = { method?: string; body?: URLSearchParams | string };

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
          'content-type': typeof init.body === 'string' ? 'application/json' : 'application/x-www-form-urlencoded',
        },
      });
    const gerbang = await this.app.proxy(buat());
    this.simpan(gerbang);
    pasangHeader({ cookie: this.cookie() });
    if (!gerbang.headers.has('x-middleware-next')) return gerbang;
    if (!new URL(path, ORIGIN).pathname.startsWith('/api/auth/')) return null;
    const res = await (init.method === 'POST' ? this.app.POST : this.app.GET)(buat());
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
