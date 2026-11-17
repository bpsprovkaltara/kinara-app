/**
 * Modul: composition Sync API tim.
 */
import { prisma } from '@/infrastructure/database/prisma/client';
import { createSyncApiClient } from '@/application/services/sync-api/create-sync-api-client';
import { listTimMembershipSnapshot } from '@/application/services/sync-api/tim-membership-snapshot';
import { listTimMembershipChanges } from '@/application/services/sync-api/tim-membership-changes';

export function resolveCreateSyncApiClient() {
  return (input: { name: string; scopes: string[]; expiresAt?: Date | null }) =>
    createSyncApiClient(prisma, input);
}

export function resolveTimMembershipSnapshot() {
  return (input: { limit: number; after?: string; snapshotCursor?: string }) =>
    listTimMembershipSnapshot(prisma, input);
}

export function resolveTimMembershipChanges() {
  return (input: { limit: number; cursor?: string; snapshotCursor?: string }) =>
    listTimMembershipChanges(prisma, input);
}
