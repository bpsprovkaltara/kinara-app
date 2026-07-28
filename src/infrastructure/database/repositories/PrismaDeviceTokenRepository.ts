/**
 * Modul: Repository Prisma device token.
 * Tanggung jawab: Upsert token unik dan penghapusan terscope pegawai.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type {
  DeleteOwnedDeviceTokenInput,
  DeviceTokenPublicData,
  IDeviceTokenRepository,
  UpsertDeviceTokenInput,
} from '@/core/repositories/IDeviceTokenRepository';

/** Implementasi persistence device token tanpa pernah mengembalikan kolom token. */
export class PrismaDeviceTokenRepository implements IDeviceTokenRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async upsertForPegawai(input: UpsertDeviceTokenInput): Promise<DeviceTokenPublicData> {
    return this.prisma.deviceToken.upsert({
      where: { token: input.token },
      create: input,
      update: {
        pegawaiId: input.pegawaiId,
        platform: input.platform,
      },
      select: {
        id: true,
        platform: true,
        updatedAt: true,
      },
    });
  }

  async deleteOwnedToken(input: DeleteOwnedDeviceTokenInput): Promise<boolean> {
    const result = await this.prisma.deviceToken.deleteMany({
      where: {
        pegawaiId: input.pegawaiId,
        token: input.token,
      },
    });

    return result.count > 0;
  }
}
