/**
 * Modul: Composition device token.
 * Tanggung jawab: Wiring repository Prisma dengan use case registrasi dan pencabutan.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaDeviceTokenRepository } from '@/infrastructure/database/repositories/PrismaDeviceTokenRepository';
import { RegisterDeviceTokenUseCase } from '@/core/use-cases/device-token/RegisterDeviceToken';
import { DeleteDeviceTokenUseCase } from '@/core/use-cases/device-token/DeleteDeviceToken';

function repository() {
  return new PrismaDeviceTokenRepository(prisma);
}

export function resolveRegisterDeviceTokenUseCase() {
  return new RegisterDeviceTokenUseCase(repository());
}

export function resolveDeleteDeviceTokenUseCase() {
  return new DeleteDeviceTokenUseCase(repository());
}
