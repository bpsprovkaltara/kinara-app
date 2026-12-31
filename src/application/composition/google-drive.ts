/**
 * Modul: Composition: google-drive.ts
 * Tanggung jawab: Wiring koneksi dan unggahan Google Drive. Mengembalikan `null` bila
 *   feature switch mati (variabel Google belum diisi), sehingga route bisa menolak dengan aman.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaGoogleDriveConnectionRepository } from '@/infrastructure/database/repositories/PrismaGoogleDriveConnectionRepository';
import { GoogleDriveClient } from '@/infrastructure/google/google-drive-client';
import { GoogleDriveEvidenceStorage } from '@/infrastructure/google/google-drive-evidence-storage';
import { GoogleOAuthClient } from '@/infrastructure/google/google-oauth-client';
import { TokenCipher } from '@/infrastructure/google/token-cipher';
import { PrismaDriveLampiranStore } from '@/infrastructure/uploads/prisma-drive-lampiran-store';
import { CreateDriveLampiranUseCase } from '@/core/use-cases/google-drive/CreateDriveLampiran';
import { GoogleDriveConnectionService } from '@/application/services/google-drive-connection-service';
import { getGoogleDriveConfig } from '@/shared/config/google-drive';

function googleDeps() {
  const config = getGoogleDriveConfig();
  if (!config) return null;
  return {
    connections: new PrismaGoogleDriveConnectionRepository(prisma),
    oauth: new GoogleOAuthClient(config),
    cipher: new TokenCipher(config.encryptionKey),
  };
}

export function resolveGoogleDriveConnectionService(): GoogleDriveConnectionService | null {
  const deps = googleDeps();
  return deps ? new GoogleDriveConnectionService(deps) : null;
}

/**
 * Mencabut izin Drive pegawai yang sudah nonaktif. Dipanggil sesudah status pegawai tersimpan, jadi
 * tidak pernah melempar; yang gagal dicoba lagi pada sinkronisasi Menara berikutnya.
 */
export async function revokeIneligibleDriveConnections(): Promise<void> {
  try {
    const result = await resolveGoogleDriveConnectionService()?.disconnectIneligible();
    if (result?.failed) console.error('[google-drive] pencabutan izin pegawai nonaktif gagal:', result.failed);
  } catch (error) {
    console.error('[google-drive] pencabutan izin pegawai nonaktif gagal:', error instanceof Error ? error.name : 'galat');
  }
}

export function resolveDriveEvidenceStorage(): GoogleDriveEvidenceStorage | null {
  const deps = googleDeps();
  return deps ? new GoogleDriveEvidenceStorage({ ...deps, drive: new GoogleDriveClient() }) : null;
}

export function resolveCreateDriveLampiranUseCase(): CreateDriveLampiranUseCase | null {
  const storage = resolveDriveEvidenceStorage();
  return storage ? new CreateDriveLampiranUseCase(new PrismaDriveLampiranStore(prisma), storage) : null;
}
