/**
 * Modul: notification-service.ts
 * Tanggung jawab: Modul sumber application/services/notification-service.ts.
 */

import { prisma } from '@/infrastructure/database/prisma/client';

export async function createNotification(
  userId: string,
  title: string,
  message: string,
  link?: string
) {
  try {
    return await prisma.notification.create({
      data: {
        userId,
        title,
        message,
        link,
      },
    });
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
}
