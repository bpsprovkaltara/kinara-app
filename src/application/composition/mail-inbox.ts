/**
 * Modul: Composition: mail-inbox.ts
 * Tanggung jawab: Wiring Kotak Masuk (IMAP). Mengembalikan `null` bila feature switch
 *   mati (MAIL_IMAP_HOST/MAIL_CRED_ENC_KEY belum diisi), sehingga route menolak dengan aman.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaMailInboxConnectionRepository } from '@/infrastructure/database/repositories/PrismaMailInboxConnectionRepository';
import { TokenCipher } from '@/infrastructure/google/token-cipher';
import { ImapMailboxGateway } from '@/infrastructure/mail/imap-mailbox-gateway';
import { MailInboxService } from '@/application/services/mail-inbox-service';
import { getMailInboxConfig } from '@/shared/config/mail-inbox';

export function resolveMailInboxService(): MailInboxService | null {
  const config = getMailInboxConfig();
  if (!config) return null;
  return new MailInboxService({
    connections: new PrismaMailInboxConnectionRepository(prisma),
    gateway: new ImapMailboxGateway({ host: config.host, port: config.port }),
    cipher: new TokenCipher(config.encryptionKey),
    allowedDomain: config.allowedDomain,
  });
}
