import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'bun:test';

describe('Next.js proxy convention', () => {
  it('menaruh proxy.ts sejajar dengan src/app, satu-satunya tempat yang dibaca Next.js', () => {
    expect(existsSync(resolve(process.cwd(), 'src/proxy.ts'))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'src/app/layout.tsx'))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'proxy.ts'))).toBe(false);
  });
});
