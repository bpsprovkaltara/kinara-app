/**
 * Preload lane komponen (issue #43): DOM happy-dom + pembersihan Testing Library.
 * Hanya dimuat lewat `bun run test:component`; lane unit tetap tanpa DOM supaya tes
 * server tidak melihat `window`/`document` global.
 */
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { afterEach } from 'bun:test';

GlobalRegistrator.register({ url: 'http://localhost/' });
// React 19 memakai flag ini untuk mengizinkan `act()` di luar peramban.
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const { cleanup } = await import('@testing-library/react');
afterEach(() => cleanup());
