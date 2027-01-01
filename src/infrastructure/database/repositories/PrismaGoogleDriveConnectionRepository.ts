/**
 * Modul: Repository: PrismaGoogleDriveConnectionRepository
 * Tanggung jawab: Implementasi Prisma koneksi Google Drive; filter soft delete.
 */

import { Prisma, PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { LOGIN_ELIGIBLE_EMPLOYEE_STATUSES } from '@/core/policies/login-eligibility';
import type {
  GoogleDriveConnectionRecord,
  IGoogleDriveConnectionRepository,
  SaveGoogleDriveConnectionInput,
} from '@/core/repositories/IGoogleDriveConnectionRepository';

type Db = Pick<PrismaClient, 'googleDriveConnection' | '$transaction'>;

const SELECT = {
  id: true,
  pegawaiId: true,
  googleSub: true,
  googleEmail: true,
  refreshTokenEncrypted: true,
  scope: true,
  rootFolderId: true,
  status: true,
  lastErrorCode: true,
  connectedAt: true,
} as const;

export class PrismaGoogleDriveConnectionRepository implements IGoogleDriveConnectionRepository {
  constructor(private readonly prisma: Db) {}

  async findActiveByPegawai(pegawaiId: string): Promise<GoogleDriveConnectionRecord | null> {
    return this.prisma.googleDriveConnection.findFirst({
      where: { pegawaiId, deletedAt: null },
      select: SELECT,
    });
  }

  async findHolderOfAccount(googleSub: string): Promise<string | null> {
    const row = await this.prisma.googleDriveConnection.findFirst({
      where: { googleSub, deletedAt: null },
      select: { pegawaiId: true },
    });
    return row?.pegawaiId ?? null;
  }

  async findIneligiblePegawaiIds(): Promise<string[]> {
    const rows = await this.prisma.googleDriveConnection.findMany({
      where: {
        deletedAt: null,
        NOT: {
          pegawai: {
            deletedAt: null,
            status: { in: [...LOGIN_ELIGIBLE_EMPLOYEE_STATUSES] },
            user: { isActive: true, deletedAt: null },
          },
        },
      },
      select: { pegawaiId: true },
    });
    return rows.map((row) => row.pegawaiId);
  }

  async replaceActive(input: SaveGoogleDriveConnectionInput) {
    try {
      return await this.closeAndCreate(input);
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      // P2002 juga muncul saat pegawai yang sama menghubungkan dari dua tab; itu bukan akun milik orang lain.
      const holder = await this.findHolderOfAccount(input.googleSub);
      if (!holder || holder === input.pegawaiId) throw error;
      return null;
    }
  }

  private closeAndCreate(input: SaveGoogleDriveConnectionInput) {
    return this.prisma.$transaction(async (tx) => {
      const previous = await tx.googleDriveConnection.findFirst({
        where: { pegawaiId: input.pegawaiId, deletedAt: null },
        select: { id: true, googleSub: true, refreshTokenEncrypted: true },
      });
      if (previous) {
        const now = new Date();
        await tx.googleDriveConnection.update({
          where: { id: previous.id },
          data: { deletedAt: now, revokedAt: now, refreshTokenEncrypted: null },
        });
      }
      const connection = await tx.googleDriveConnection.create({
        data: {
          pegawaiId: input.pegawaiId,
          googleSub: input.googleSub,
          googleEmail: input.googleEmail,
          refreshTokenEncrypted: input.refreshTokenEncrypted,
          scope: input.scope,
          status: 'ACTIVE',
        },
        select: SELECT,
      });
      return {
        connection,
        previous: previous ? { googleSub: previous.googleSub, refreshTokenEncrypted: previous.refreshTokenEncrypted } : null,
      };
    });
  }

  async markError(id: string, code: string): Promise<void> {
    await this.prisma.googleDriveConnection.updateMany({
      where: { id, deletedAt: null },
      data: { status: 'ERROR', lastErrorCode: code.slice(0, 100) },
    });
  }

  async setRootFolder(id: string, rootFolderId: string): Promise<void> {
    await this.prisma.googleDriveConnection.updateMany({
      where: { id, deletedAt: null },
      data: { rootFolderId },
    });
  }

  async revoke(id: string): Promise<void> {
    const now = new Date();
    await this.prisma.googleDriveConnection.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: now, revokedAt: now, refreshTokenEncrypted: null },
    });
  }
}
