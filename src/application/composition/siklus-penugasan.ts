/**
 * Modul: Composition: siklus-penugasan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaSiklusPenugasanRepository } from '@/infrastructure/database/repositories/PrismaSiklusPenugasanRepository';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { PrismaLaporanBulananRepository } from '@/infrastructure/database/repositories/PrismaLaporanBulananRepository';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { PrismaNotificationPort } from '@/infrastructure/notifications/PrismaNotificationPort';
import { ListSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/ListSiklusPenugasan';
import { CreateSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/CreateSiklusPenugasan';
import { ReleaseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/ReleaseSiklusPenugasan';
import { CloseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/CloseSiklusPenugasan';
import { OpenCyclesForActiveTimsUseCase } from '@/core/use-cases/siklus-penugasan/OpenCyclesForActiveTims';
import { ReleaseDueScheduledCyclesUseCase } from '@/core/use-cases/siklus-penugasan/ReleaseDueScheduledCycles';
import { CloseDueCyclesForActiveTimsUseCase } from '@/core/use-cases/siklus-penugasan/CloseDueCyclesForActiveTims';
import { EnsureWeeklySiklusUseCase } from '@/core/use-cases/siklus-penugasan/EnsureWeeklySiklus';
import { ReleaseSiklusPushNotifier } from '@/application/services/release-siklus-push-notifier';
import { PrismaReleaseSiklusRecipientProvider } from '@/infrastructure/notifications/PrismaReleaseSiklusRecipientProvider';
import { NullPushNotificationSender } from '@/infrastructure/notifications/NullPushNotificationSender';
import { FirebasePushNotificationSender } from '@/infrastructure/notifications/FirebasePushNotificationSender';

function siklusRepo() {
  return new PrismaSiklusPenugasanRepository(prisma);
}

/** Resolver repository siklus penugasan untuk operasi entity langsung (schedule-release) di route. */
export function resolveSiklusPenugasanRepository() {
  return siklusRepo();
}

export function resolveListSiklusPenugasanUseCase() {
  return new ListSiklusPenugasanUseCase(siklusRepo());
}

export function resolveCreateSiklusPenugasanUseCase() {
  return new CreateSiklusPenugasanUseCase(siklusRepo());
}

export function resolveReleaseSiklusPenugasanUseCase() {
  return new ReleaseSiklusPenugasanUseCase(siklusRepo());
}

export function resolveCloseSiklusPenugasanUseCase() {
  return new CloseSiklusPenugasanUseCase(
    siklusRepo(),
    new PrismaAktivitasRepository(prisma),
    new PrismaLaporanBulananRepository(prisma),
    prisma,
  );
}

export function resolveOpenCyclesForActiveTimsUseCase() {
  return new OpenCyclesForActiveTimsUseCase(
    siklusRepo(),
    new PrismaTimRepository(prisma),
    new PrismaNotificationPort(prisma),
  );
}

export function resolveReleaseDueScheduledCyclesUseCase() {
  return new ReleaseDueScheduledCyclesUseCase(siklusRepo());
}

/** Replace NullPushNotificationSender with the Firebase adapter when configured. */
export function resolveReleaseSiklusPushNotifier() {
  const sender = process.env.FIREBASE_SERVICE_ACCOUNT
    ? new FirebasePushNotificationSender(prisma)
    : new NullPushNotificationSender();
  return new ReleaseSiklusPushNotifier(
    sender,
    new PrismaReleaseSiklusRecipientProvider(prisma),
  );
}

export function resolveCloseDueCyclesForActiveTimsUseCase() {
  return new CloseDueCyclesForActiveTimsUseCase(
    siklusRepo(),
    new PrismaAktivitasRepository(prisma),
    new PrismaLaporanBulananRepository(prisma),
    prisma,
  );
}

/** Cadangan penjadwal: pastikan siklus mingguan tim ada dan dirilis saat ketua mendelegasikan. */
export function resolveEnsureWeeklySiklusUseCase() {
  return new EnsureWeeklySiklusUseCase(
    siklusRepo(),
    new PrismaTimRepository(prisma),
    new PrismaAktivitasRepository(prisma),
    new PrismaLaporanBulananRepository(prisma),
    prisma,
  );
}
