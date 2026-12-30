/**
 * Modul: Repository: PrismaMailInboxConnectionRepository
 * Tanggung jawab: Implementasi Prisma koneksi Kotak Masuk (IMAP); filter soft delete.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type {
  IMailInboxConnectionRepository,
  MailInboxConnectionRecord,
  SaveMailInboxConnectionInput,
} from '@/core/repositories/IMailInboxConnectionRepository';

type Db = Pick<PrismaClient, 'mailInboxConnection' | '$transaction'>;

const SELECT = {
  id: true,
  pegawaiId: true,
  username: true,
  passwordEncrypted: true,
  status: true,
  lastErrorCode: true,
  connectedAt: true,
} as const;

export class PrismaMailInboxConnectionRepository implements IMailInboxConnectionRepository {
  constructor(private readonly prisma: Db) {}

  async findActiveByPegawai(pegawaiId: string): Promise<MailInboxConnectionRecord | null> {
    return this.prisma.mailInboxConnection.findFirst({
      where: { pegawaiId, deletedAt: null },
      select: SELECT,
    });
  }

  async replaceActive(input: SaveMailInboxConnectionInput): Promise<MailInboxConnectionRecord> {
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      await tx.mailInboxConnection.updateMany({
        where: { pegawaiId: input.pegawaiId, deletedAt: null },
        data: { deletedAt: now, revokedAt: now, passwordEncrypted: null },
      });
      return tx.mailInboxConnection.create({
        data: {
          pegawaiId: input.pegawaiId,
          username: input.username,
          passwordEncrypted: input.passwordEncrypted,
          status: 'ACTIVE',
        },
        select: SELECT,
      });
    });
  }

  async markError(id: string, code: string): Promise<void> {
    await this.prisma.mailInboxConnection.updateMany({
      where: { id, deletedAt: null },
      data: { status: 'ERROR', lastErrorCode: code.slice(0, 100) },
    });
  }

  async markActive(id: string): Promise<void> {
    await this.prisma.mailInboxConnection.updateMany({
      where: { id, deletedAt: null, status: 'ERROR' },
      data: { status: 'ACTIVE', lastErrorCode: null },
    });
  }

  async revoke(id: string): Promise<void> {
    const now = new Date();
    await this.prisma.mailInboxConnection.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: now, revokedAt: now, passwordEncrypted: null },
    });
  }
}
