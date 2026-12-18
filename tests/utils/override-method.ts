/**
 * Timpa satu method pada objek (mis. klien Prisma atau model-nya) dan pulihkan lagi.
 * Pengganti `vi.spyOn(...).mockImplementation(...)` untuk objek proxy Prisma: `bun test`
 * menimpa properti dengan assignment dan proxy Prisma mengabaikannya, sedangkan
 * `defineProperty` bekerja di Bun maupun Vitest.
 */
export function overrideMethod<T extends object>(
  target: T,
  key: keyof T & string,
  implementation: (...args: unknown[]) => unknown,
  { once = false }: { once?: boolean } = {},
): { mockRestore: () => void } {
  const original = (target as Record<string, unknown>)[key];
  const enumerable = Object.getOwnPropertyDescriptor(target, key)?.enumerable ?? true;
  const set = (value: unknown) =>
    Object.defineProperty(target, key, { value, configurable: true, writable: true, enumerable });
  const mockRestore = () => {
    set(original);
  };
  set((...args: unknown[]) => {
    if (once) mockRestore();
    return implementation(...args);
  });
  return { mockRestore };
}
