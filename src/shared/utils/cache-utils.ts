/**
 * Modul: Util: cache-utils.ts
 * Tanggung jawab: Helper bersama lintas layer.
 */

import { unstable_cache } from 'next/cache';
import { cache } from 'react';

interface CacheOptions {
  tags?: string[];
  revalidate?: number; 
}

/**
 * Creates a cached version of a function that fetches data.
 * @param fn The function to cache
 * @param keyParts Unique keys for the cache
 * @param options Cache options (tags, revalidate)
 */
export function createCachedFetcher<T, Args extends any[]>(
  fn: (...args: Args) => Promise<T>,
  keyParts: string[],
  options: CacheOptions = {}
) {

  const nextCachedFn = unstable_cache(
    async (...args: Args) => fn(...args),
    keyParts,
    {
      revalidate: options.revalidate ?? 3600, 
      tags: options.tags,
    }
  );

  return cache(nextCachedFn);
}

export const CACHE_TAGS = {
  UNIT_KERJA: 'unit-kerja',
  PERIODE_KINERJA: 'periode-kinerja',
  PEGAWAI: 'pegawai',
  TIM: 'tim',
};
