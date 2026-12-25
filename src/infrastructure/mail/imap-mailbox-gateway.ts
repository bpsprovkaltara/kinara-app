/**
 * Modul: Gateway IMAP untuk Kotak Masuk (ImapFlow).
 * Tanggung jawab: Membuka INBOX kotak surat kantor atas nama pegawai, membaca
 *   daftar dan isi surel, lalu menutup koneksi. Satu koneksi per permintaan,
 *   tanpa IDLE, selalu TLS ke host dari konfigurasi server.
 */

import { ImapFlow, type ImapFlowOptions, type MessageStructureObject } from 'imapflow';
import {
  MailboxError,
  type IMailboxGateway,
  type MailAddress,
  type MailAttachmentContent,
  type MailboxCredentials,
  type MailDetail,
  type MailListQuery,
  type MailListResult,
  type MailSummary,
} from '@/core/ports/MailboxGateway';
import { extractAttachment, parseMailDetail } from '@/infrastructure/mail/mail-message-parser';

/** Surel lebih besar dari ini tidak dibuka di Kinara (pegawai diarahkan ke webmail). */
export const MAX_MESSAGE_BYTES = 25 * 1024 * 1024;
const INBOX = 'INBOX';

/** Bagian minimal ImapFlow yang dipakai, agar bisa diganti tiruan dalam tes. */
export type ImapClient = Pick<
  ImapFlow,
  'connect' | 'logout' | 'close' | 'getMailboxLock' | 'search' | 'fetch' | 'fetchOne' | 'messageFlagsAdd' | 'status'
>;

export type ImapClientFactory = (options: ImapFlowOptions) => ImapClient;

export interface ImapMailboxGatewayOptions {
  host: string;
  port: number;
  createClient?: ImapClientFactory;
}

function toAddress(value: { name?: string; address?: string } | undefined): MailAddress | null {
  if (!value) return null;
  return { name: value.name?.trim() || null, address: value.address?.trim() || null };
}

function toIso(value: Date | string | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** `true` bila struktur MIME memuat bagian yang ditandai lampiran (bukan gambar inline). */
export function structureHasAttachment(node: MessageStructureObject | undefined): boolean {
  if (!node) return false;
  if (node.childNodes?.length) return node.childNodes.some(structureHasAttachment);
  return node.disposition?.toLowerCase() === 'attachment';
}

function isAuthError(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'authenticationFailed' in error && error.authenticationFailed);
}

export class ImapMailboxGateway implements IMailboxGateway {
  private readonly createClient: ImapClientFactory;

  constructor(private readonly options: ImapMailboxGatewayOptions) {
    this.createClient = options.createClient ?? ((opts) => new ImapFlow(opts));
  }

  private async withInbox<T>(credentials: MailboxCredentials, work: (client: ImapClient) => Promise<T>): Promise<T> {
    const client = this.createClient({
      host: this.options.host,
      port: this.options.port,
      secure: true,
      auth: { user: credentials.username, pass: credentials.password },
      logger: false,
      disableAutoIdle: true,
      connectionTimeout: 15_000,
      greetingTimeout: 10_000,
      socketTimeout: 60_000,
    });
    try {
      await client.connect();
    } catch (error) {
      client.close();
      if (isAuthError(error)) throw new MailboxError('AUTH_FAILED', 'Login kotak surat ditolak');
      throw new MailboxError('UNAVAILABLE', 'Server surel tidak dapat dihubungi');
    }
    try {
      const lock = await client.getMailboxLock(INBOX);
      try {
        return await work(client);
      } finally {
        lock.release();
      }
    } catch (error) {
      if (error instanceof MailboxError) throw error;
      throw new MailboxError('UNAVAILABLE', 'Gagal membaca kotak surat');
    } finally {
      await client.logout().catch(() => client.close());
    }
  }

  async verify(credentials: MailboxCredentials): Promise<void> {
    await this.withInbox(credentials, async () => undefined);
  }

  async list(credentials: MailboxCredentials, query: MailListQuery): Promise<MailListResult> {
    return this.withInbox(credentials, async (client) => {
      const search = query.search?.trim();
      const criteria = {
        ...(query.unreadOnly ? { seen: false } : {}),
        ...(search ? { or: [{ subject: search }, { from: search }] } : {}),
      };
      const found = await client.search(Object.keys(criteria).length ? criteria : { all: true }, { uid: true });
      const uids = (Array.isArray(found) ? found : []).sort((a, b) => b - a);
      const pageUids = uids.slice((query.page - 1) * query.limit, query.page * query.limit);
      const status = await client.status(INBOX, { unseen: true });
      const unreadCount = status && typeof status.unseen === 'number' ? status.unseen : 0;

      const items: MailSummary[] = [];
      if (pageUids.length) {
        for await (const message of client.fetch(
          pageUids.join(','),
          { uid: true, envelope: true, flags: true, size: true, bodyStructure: true, internalDate: true },
          { uid: true },
        )) {
          items.push({
            uid: message.uid,
            from: toAddress(message.envelope?.from?.[0]),
            subject: message.envelope?.subject?.trim() || '(tanpa perihal)',
            date: toIso(message.envelope?.date ?? message.internalDate),
            seen: message.flags?.has('\\Seen') ?? false,
            hasAttachments: structureHasAttachment(message.bodyStructure),
            sizeBytes: message.size ?? 0,
          });
        }
      }
      items.sort((a, b) => b.uid - a.uid);
      return { items, total: uids.length, unreadCount };
    });
  }

  private async fetchSource(client: ImapClient, uid: number): Promise<Buffer> {
    const meta = await client.fetchOne(String(uid), { uid: true, size: true }, { uid: true });
    if (!meta) throw new MailboxError('NOT_FOUND', 'Surel tidak ditemukan');
    if ((meta.size ?? 0) > MAX_MESSAGE_BYTES) throw new MailboxError('TOO_LARGE', 'Surel terlalu besar untuk dibuka di Kinara');
    // fetch `source` memakai BODY.PEEK, jadi membaca tidak mengubah tanda terbaca.
    const message = await client.fetchOne(String(uid), { uid: true, source: true }, { uid: true });
    if (!message || !message.source) throw new MailboxError('NOT_FOUND', 'Surel tidak ditemukan');
    return message.source;
  }

  async read(credentials: MailboxCredentials, uid: number, options: { markSeen: boolean }): Promise<MailDetail> {
    return this.withInbox(credentials, async (client) => {
      const source = await this.fetchSource(client, uid);
      const detail = await parseMailDetail(uid, source);
      if (options.markSeen) await client.messageFlagsAdd(String(uid), ['\\Seen'], { uid: true });
      return detail;
    });
  }

  async attachment(credentials: MailboxCredentials, uid: number, index: number): Promise<MailAttachmentContent> {
    return this.withInbox(credentials, async (client) => {
      const content = await extractAttachment(await this.fetchSource(client, uid), index);
      if (!content) throw new MailboxError('NOT_FOUND', 'Lampiran tidak ditemukan');
      return content;
    });
  }
}
