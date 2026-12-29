/**
 * Modul: client HTTP Menara.
 * Memvalidasi kontrak sinkronisasi dan menjaga secret tetap di boundary server.
 */
import { z } from 'zod';

// Skema sengaja tidak strict: Menara boleh menambah field tanpa mematahkan Kinara (docs/sync-api.md di repo Menara).
const cursorSchema = z.string().regex(/^\d+$/);
const nullableString = z.string().nullable();
const unitSchema = z.object({ id: z.string(), code: z.string(), kodeBps: nullableString, name: z.string() });
export const menaraPegawaiSchema = z.object({
  id: z.string(), nip: z.string().regex(/^\d{18}$/), nipBps: nullableString.optional(), namaLengkap: z.string().min(1), email: z.string().email(), username: nullableString.optional(),
  nomorHp: nullableString.optional(), foto: z.string().url().refine((value) => value.startsWith('https://')).nullable().optional(), unitKerjaId: z.string(), unitKerja: unitSchema.optional(),
  atasanId: nullableString.optional(), jabatan: z.string().min(1), jabatanPenugasan: nullableString.optional(),
  jenisJabatan: z.enum(['JPT', 'ADMINISTRATOR', 'PENGAWAS', 'PELAKSANA', 'FUNGSIONAL']),
  jenjangJabatanId: nullableString.optional(), golongan: z.string().min(1), golonganId: nullableString.optional(), eselon: nullableString.optional(),
  status: z.enum(['AKTIF', 'CUTI', 'PENSIUN', 'PINDAH', 'NON_AKTIF']), statusKepegawaian: nullableString.optional(),
  tmtCpns: nullableString.optional(), tmtGolongan: nullableString.optional(), tmtJabatan: nullableString.optional(),
  tanggalMasuk: z.string().datetime(), updatedAt: z.string().datetime(), deleted: z.boolean(),
});

const changeEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({ cursor: cursorSchema, action: z.enum(['UPSERT', 'DELETE']), source: z.string(), occurredAt: z.string().datetime(), pegawai: menaraPegawaiSchema })),
  nextCursor: cursorSchema, hasMore: z.boolean(),
}).passthrough();

const snapshotEnvelopeSchema = z.object({
  success: z.literal(true), data: z.array(menaraPegawaiSchema.refine((pegawai) => pegawai.unitKerja !== undefined, 'Descriptor unitKerja wajib pada snapshot')),
  snapshotCursor: cursorSchema, nextAfterId: z.string().nullable(), hasMore: z.boolean(),
}).passthrough();

export type MenaraPegawai = z.infer<typeof menaraPegawaiSchema>;
export type MenaraChangePage = { changes: z.infer<typeof changeEnvelopeSchema>['data']; nextCursor: string; hasMore: boolean };
export type MenaraSnapshotPage = { pegawai: MenaraPegawai[]; snapshotCursor: string; nextAfterId: string | null; hasMore: boolean };

/** Kegagalan terklasifikasi tanpa response body atau credential upstream. */
export class MenaraClientError extends Error {
  constructor(public readonly code: string, message: string, public readonly status?: number) { super(message); this.name = 'MenaraClientError'; }
}

type Options = { baseUrl: string; apiKey: string; fetcher?: typeof fetch; timeoutMs?: number; retryDelayMs?: number; environment?: string };

/** Client keyset/cursor Menara dengan timeout, retry terbatas, dan validasi Zod. */
export class MenaraClient {
  private readonly baseUrl: string;
  private readonly fetcher: typeof fetch;
  private readonly timeoutMs: number;
  private readonly retryDelayMs: number;
  constructor(private readonly options: Options) {
    const url = new URL(options.baseUrl);
    if ((options.environment ?? process.env.NODE_ENV) === 'production' && url.protocol !== 'https:') throw new Error('MENARA_BASE_URL wajib menggunakan HTTPS di production');
    if (!options.apiKey) throw new Error('MENARA_API_KEY wajib diisi');
    this.baseUrl = url.toString().replace(/\/$/, ''); this.fetcher = options.fetcher ?? fetch; this.timeoutMs = options.timeoutMs ?? 15_000; this.retryDelayMs = options.retryDelayMs ?? 250;
  }

  async getChanges(since: string, limit = 500): Promise<MenaraChangePage> {
    cursorSchema.parse(since);
    const envelope = this.parseContract(changeEnvelopeSchema, await this.request(`/api/sync/v1/pegawai/changes?since=${since}&limit=${limit}`));
    if (envelope.data.some((event) => (event.action === 'DELETE') !== event.pegawai.deleted)) throw new MenaraClientError('CONTRACT_ERROR', 'Action dan tombstone Menara tidak konsisten');
    const eventCursors = envelope.data.map((event) => BigInt(event.cursor));
    if (eventCursors.some((cursor, index) => cursor <= BigInt(since) || (index > 0 && cursor <= eventCursors[index - 1]))) throw new MenaraClientError('CURSOR_INTEGRITY_ERROR', 'Urutan cursor event Menara tidak valid');
    if (BigInt(envelope.nextCursor) < BigInt(since) || (envelope.hasMore && BigInt(envelope.nextCursor) <= BigInt(since))) throw new MenaraClientError('NO_PAGINATION_PROGRESS', 'Cursor Menara tidak membuat progres');
    if (eventCursors.length > 0 && eventCursors.at(-1) !== BigInt(envelope.nextCursor)) throw new MenaraClientError('CURSOR_INTEGRITY_ERROR', 'Cursor akhir Menara tidak cocok dengan event terakhir');
    return { changes: envelope.data, nextCursor: envelope.nextCursor, hasMore: envelope.hasMore };
  }

  async getSnapshotPage(input: { afterId?: string; snapshotCursor?: string; limit?: number } = {}): Promise<MenaraSnapshotPage> {
    const query = new URLSearchParams({ afterId: input.afterId ?? '', limit: String(input.limit ?? 500) });
    if (input.snapshotCursor) query.set('snapshotCursor', input.snapshotCursor);
    const envelope = this.parseContract(snapshotEnvelopeSchema, await this.request(`/api/sync/v1/pegawai/snapshot?${query}`));
    if (input.snapshotCursor && envelope.snapshotCursor !== input.snapshotCursor) throw new MenaraClientError('CURSOR_INTEGRITY_ERROR', 'Anchor snapshot Menara berubah');
    if (envelope.hasMore && (!envelope.nextAfterId || envelope.nextAfterId <= (input.afterId ?? ''))) throw new MenaraClientError('NO_PAGINATION_PROGRESS', 'Keyset Menara tidak membuat progres');
    return { pegawai: envelope.data, snapshotCursor: envelope.snapshotCursor, nextAfterId: envelope.nextAfterId, hasMore: envelope.hasMore };
  }

  private async request(path: string): Promise<unknown> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await this.fetcher(`${this.baseUrl}${path}`, { headers: { Authorization: `Bearer ${this.options.apiKey}` }, signal: AbortSignal.timeout(this.timeoutMs) });
        if (!response.ok) {
          if (attempt < 2 && (response.status === 408 || response.status === 429 || response.status >= 500)) { await this.backoff(attempt); continue; }
          throw new MenaraClientError('HTTP_ERROR', `Menara merespons HTTP ${response.status}`, response.status);
        }
        const body: unknown = await response.json();
        return body;
      } catch (error) {
        if (error instanceof z.ZodError || error instanceof SyntaxError) throw new MenaraClientError('CONTRACT_ERROR', 'Kontrak respons Menara tidak valid');
        if (error instanceof MenaraClientError) throw error;
        if (attempt < 2) { await this.backoff(attempt); continue; }
        throw new MenaraClientError('NETWORK_ERROR', 'Menara tidak dapat dihubungi');
      }
    }
    throw new MenaraClientError('NETWORK_ERROR', 'Menara tidak dapat dihubungi');
  }

  private backoff(attempt: number) { return new Promise<void>((resolve) => setTimeout(resolve, this.retryDelayMs * 2 ** attempt)); }

  private parseContract<T>(schema: z.ZodType<T>, value: unknown): T {
    const result = schema.safeParse(value);
    if (!result.success) throw new MenaraClientError('CONTRACT_ERROR', 'Kontrak respons Menara tidak valid');
    return result.data;
  }
}
