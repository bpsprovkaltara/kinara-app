/**
 * Modul: Hook: use-debounced-value.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk debounced value.
 */

import { useEffect, useState } from "react";

/** Hook React Query: useDebouncedValue. */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);

  return debounced;
}
