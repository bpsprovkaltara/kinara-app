/**
 * Modul: Layanan Kotak Masuk (IMAP hanya baca) per pegawai.
 * Tanggung jawab: Menghubungkan kotak surat kantor (kata sandi diverifikasi ke server
 *   lalu disimpan terenkripsi), status, pemutusan, serta membaca daftar, isi, dan
 *   lampiran surel. Panggilan IMAP selalu di luar transaksi DB.
 */

import type {
  IMailInboxConnectionRepository,
  MailInboxConnectionRecord,
  MailInboxConnectionStatus,
} from '@/core/repositories/IMailInboxConnectionRepository';
import {
  MailboxError,
  type IMailboxGateway,
  type MailAttachmentContent,
  type MailboxCredentials,
  type MailDetail,
  type MailListQuery,
  type MailListResult,
} from '@/core/ports/MailboxGateway';
import { AppError } from '@/application/errors/AppError';
import { ConflictError } from '@/application/errors/ConflictError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import type { TokenCipher } from '@/infrastructure/google/token-cipher';

const PASSWORD_PURPOSE = 'mail-inbox-password';

export interface MailInboxStatus {
  connected: boolean;
  status: MailInboxConnectionStatus | null;
  username: string | null;
  connectedAt: string | null;
  lastErrorCode: string | null;
}

export interface MailInboxServiceDeps {
  connections: IMailInboxConnectionRepository;
  gateway: IMailboxGateway;
  cipher: TokenCipher;
  /** Domain alamat yang boleh dihubungkan; `null` = semua. */
  allowedDomain: string | null;
}

function toStatus(connection: MailInboxConnectionRecord | null): MailInboxStatus {
  if (!connection) return { connected: false, status: null, username: null, connectedAt: null, lastErrorCode: null };
  return {
    connected: connection.status === 'ACTIVE',
    status: connection.status,
    username: connection.username,
    connectedAt: connection.connectedAt.toISOString(),
    lastErrorCode: connection.lastErrorCode,
  };
}

function unavailable(): AppError {
  return new AppError('APPLICATION_ERROR', 'Server surel tidak dapat dihubungi. Coba lagi nanti.');
}

export class MailInboxService {
  constructor(private readonly deps: MailInboxServiceDeps) {}

  async status(pegawaiId: string): Promise<MailInboxStatus> {
    return toStatus(await this.deps.connections.findActiveByPegawai(pegawaiId));
  }

  /** Memverifikasi login ke server IMAP lalu menyimpan kata sandi terenkripsi. */
  async connect(pegawaiId: string, input: { username: string; password: string }): Promise<MailInboxStatus> {
    const username = input.username.trim().toLowerCase();
    const domain = this.deps.allowedDomain;
    if (domain && !username.endsWith(`@${domain}`)) {
      throw new ValidationError(`Gunakan alamat surel kantor @${domain}`);
    }
    try {
      await this.deps.gateway.verify({ username, password: input.password });
    } catch (error) {
      if (error instanceof MailboxError && error.code === 'AUTH_FAILED') {
        throw new ValidationError('Login ditolak server surel. Periksa alamat dan kata sandi.');
      }
      throw unavailable();
    }
    const connection = await this.deps.connections.replaceActive({
      pegawaiId,
      username,
      passwordEncrypted: this.deps.cipher.encrypt(input.password, PASSWORD_PURPOSE),
    });
    return toStatus(connection);
  }

  async disconnect(pegawaiId: string): Promise<boolean> {
    const connection = await this.deps.connections.findActiveByPegawai(pegawaiId);
    if (!connection) return false;
    await this.deps.connections.revoke(connection.id);
    return true;
  }

  private async credentials(pegawaiId: string): Promise<{ connection: MailInboxConnectionRecord; credentials: MailboxCredentials }> {
    const connection = await this.deps.connections.findActiveByPegawai(pegawaiId);
    if (!connection) throw new NotFoundError('Kotak surat belum terhubung');
    const password = connection.passwordEncrypted
      ? this.deps.cipher.decrypt(connection.passwordEncrypted, PASSWORD_PURPOSE)
      : null;
    if (!password) {
      // Kunci enkripsi diganti atau data rusak: pegawai perlu menghubungkan ulang.
      await this.deps.connections.markError(connection.id, 'DECRYPT_FAILED');
      throw new ConflictError('Hubungkan ulang kotak surat Anda');
    }
    return { connection, credentials: { username: connection.username, password } };
  }

  private async run<T>(pegawaiId: string, work: (credentials: MailboxCredentials) => Promise<T>): Promise<T> {
    const { connection, credentials } = await this.credentials(pegawaiId);
    try {
      const result = await work(credentials);
      if (connection.status === 'ERROR') await this.deps.connections.markActive(connection.id);
      return result;
    } catch (error) {
      if (!(error instanceof MailboxError)) throw error;
      switch (error.code) {
        case 'AUTH_FAILED':
          // Kata sandi kantor berubah: tandai agar UI meminta kata sandi baru.
          await this.deps.connections.markError(connection.id, 'AUTH_FAILED');
          throw new ConflictError('Login kotak surat ditolak. Hubungkan ulang dengan kata sandi terbaru.');
        case 'NOT_FOUND':
          throw new NotFoundError(error.message);
        case 'TOO_LARGE':
          throw new ValidationError('Surel terlalu besar untuk dibuka di Kinara. Buka lewat webmail.');
        default:
          throw unavailable();
      }
    }
  }

  async list(pegawaiId: string, query: MailListQuery): Promise<MailListResult> {
    return this.run(pegawaiId, (credentials) => this.deps.gateway.list(credentials, query));
  }

  async read(pegawaiId: string, uid: number): Promise<MailDetail> {
    return this.run(pegawaiId, (credentials) => this.deps.gateway.read(credentials, uid, { markSeen: true }));
  }

  async attachment(pegawaiId: string, uid: number, index: number): Promise<MailAttachmentContent> {
    return this.run(pegawaiId, (credentials) => this.deps.gateway.attachment(credentials, uid, index));
  }
}
