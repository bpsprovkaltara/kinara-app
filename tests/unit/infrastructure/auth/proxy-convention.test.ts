import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'bun:test';

describe('Next.js proxy convention', () => {
  it('menggunakan proxy.ts dan tidak lagi menyediakan middleware.ts di root', () => {
    expect(existsSync(resolve(process.cwd(), 'proxy.ts'))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'middleware.ts'))).toBe(false);
  });
});
