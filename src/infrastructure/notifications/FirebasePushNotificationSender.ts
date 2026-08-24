/**
 * Modul: Adapter push notification Firebase.
 * Tanggung jawab: Mengirim FCM per batch dan membersihkan token permanen invalid.
 */

import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getMessaging, type BatchResponse, type Messaging } from 'firebase-admin/messaging';
import { z } from 'zod';
import type {
  IPushNotificationSender,
  PushNotificationSummary,
  SendPushNotificationInput,
} from '@/core/ports/IPushNotificationSender';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

const MAX_FCM_BATCH_SIZE = 500;
const MAX_SERVICE_ACCOUNT_BASE64_LENGTH = 128 * 1024;
const PERMANENT_TOKEN_ERROR_CODES = new Set([
  'messaging/invalid-registration-token',
  'messaging/registration-token-not-registered',
]);

const serviceAccountSchema = z.object({
  project_id: z.string().trim().min(1),
  client_email: z.string().trim().email(),
  private_key: z.string().min(1).refine(
    (value) => value.includes('-----BEGIN PRIVATE KEY-----')
      && value.includes('-----END PRIVATE KEY-----'),
  ),
});

type MessagingClient = Pick<Messaging, 'sendEachForMulticast'>;
type DeviceTokenClient = Pick<PrismaClient, 'deviceToken'>;
type TokenRow = { id: string; token: string };

/**
 * Mendekode service account base64 dengan pesan error generik agar rahasia
 * tidak ikut masuk log ketika konfigurasi salah.
 */
export function parseFirebaseServiceAccount(encoded: string | undefined): {
  project_id: string;
  client_email: string;
  private_key: string;
} {
  if (!encoded) throw new Error('FIREBASE_SERVICE_ACCOUNT tidak dikonfigurasi');
  const normalized = encoded.trim();
  if (
    normalized.length === 0
    || normalized.length > MAX_SERVICE_ACCOUNT_BASE64_LENGTH
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)
    || normalized.length % 4 !== 0
  ) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT tidak valid');
  }

  try {
    const decoded = Buffer.from(normalized, 'base64').toString('utf8');
    const parsed = serviceAccountSchema.safeParse(JSON.parse(decoded));
    if (!parsed.success) throw new Error('invalid');
    return parsed.data;
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT tidak valid');
  }
}

let messagingSingleton: Messaging | undefined;

/** Membuat Firebase Messaging singleton secara lazy dari environment backend. */
export function getFirebaseMessaging(): Messaging {
  if (messagingSingleton) return messagingSingleton;
  const account = parseFirebaseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
  const app = getApps()[0] ?? initializeApp({
    credential: cert({
      projectId: account.project_id,
      clientEmail: account.client_email,
      privateKey: account.private_key,
    } satisfies ServiceAccount),
  });
  messagingSingleton = getMessaging(app);
  return messagingSingleton;
}

function emptySummary(targeted = 0): PushNotificationSummary {
  return { targeted, sent: 0, failed: 0, removed: 0 };
}

function chunks<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) => (
    items.slice(index * size, (index + 1) * size)
  ));
}

function permanentFailures(rows: TokenRow[], response: BatchResponse): TokenRow[] {
  return response.responses.flatMap((item, index) => {
    const code = item.error?.code;
    return !item.success && code && PERMANENT_TOKEN_ERROR_CODES.has(code)
      ? [rows[index]]
      : [];
  });
}

/** Adapter FCM dengan batching maksimal 500 dan cleanup token permanen invalid. */
export class FirebasePushNotificationSender implements IPushNotificationSender {
  constructor(
    private readonly prisma: DeviceTokenClient,
    private readonly messaging: MessagingClient = getFirebaseMessaging(),
  ) {}

  async sendToPegawaiIds(input: SendPushNotificationInput): Promise<PushNotificationSummary> {
    const pegawaiIds = [...new Set(input.pegawaiIds.filter((id) => id.length > 0))];
    if (pegawaiIds.length === 0) return emptySummary();

    const tokenRows = await this.prisma.deviceToken.findMany({
      where: { pegawaiId: { in: pegawaiIds } },
      select: { id: true, token: true },
      orderBy: { id: 'asc' },
    });
    const summary = emptySummary(tokenRows.length);
    if (tokenRows.length === 0) return summary;

    const invalidRows: TokenRow[] = [];
    for (const batch of chunks(tokenRows, MAX_FCM_BATCH_SIZE)) {
      const response = await this.messaging.sendEachForMulticast({
        tokens: batch.map((row) => row.token),
        notification: input.notification,
        data: { ...input.data },
      });
      summary.sent += response.responses.filter((item) => item.success).length;
      summary.failed += response.responses.filter((item) => !item.success).length;
      invalidRows.push(...permanentFailures(batch, response));
    }

    if (invalidRows.length > 0) {
      const deletion = await this.prisma.deviceToken.deleteMany({
        where: {
          OR: invalidRows.map((row) => ({ id: row.id, token: row.token })),
        },
      });
      summary.removed = deletion.count;
    }

    return summary;
  }
}
