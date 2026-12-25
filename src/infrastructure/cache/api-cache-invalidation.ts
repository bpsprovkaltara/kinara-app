/**
 * Modul: Cache: api-cache-invalidation.ts
 * Tanggung jawab: Redis / cache-aside untuk performa API.
 */

import { revalidateTag } from "next/cache";

import { bumpCacheVersions } from "@/infrastructure/cache/cache-aside";
import { CACHE_TAGS } from "@/shared/utils/cache-utils";

export const API_CACHE_NAMESPACES = {
  DASHBOARD: "dashboard",
  SEARCH: "search",
  RENCANA_KINERJA: "rencana-kinerja",
} as const;

export async function invalidateDashboardAndSearch(): Promise<void> {
  await bumpCacheVersions([
    API_CACHE_NAMESPACES.DASHBOARD,
    API_CACHE_NAMESPACES.SEARCH,
  ]);
}

/** Hanya pencarian global, mis. setelah Bahan berubah. */
export async function invalidateSearch(): Promise<void> {
  await bumpCacheVersions([API_CACHE_NAMESPACES.SEARCH]);
}

export async function invalidatePlanningViews(): Promise<void> {
  await bumpCacheVersions([
    API_CACHE_NAMESPACES.DASHBOARD,
    API_CACHE_NAMESPACES.SEARCH,
    API_CACHE_NAMESPACES.RENCANA_KINERJA,
  ]);
}

export async function invalidateReferenceData(tags: Array<keyof typeof CACHE_TAGS>): Promise<void> {
  for (const tag of tags) {
    // Mutasi referensi harus langsung membuat data lama kedaluwarsa.
    revalidateTag(CACHE_TAGS[tag], { expire: 0 });
  }
}
