/**
 * Ambang selisih baseline tangkapan layar (issue #60) adalah angka yang
 * dikonsumsi lintas run Playwright; test ini tidak butuh browser, hanya
 * menjaga nilainya tetap terdokumentasi dan masuk akal (0 < ambang <= 5%).
 */
import { describe, expect, it } from 'bun:test';
import { VISUAL_DIFF_MAX_PIXEL_RATIO } from '../../e2e/visual-baseline.constants';

describe('VISUAL_DIFF_MAX_PIXEL_RATIO', () => {
  it('tercatat sebagai rasio kecil dan positif', () => {
    expect(VISUAL_DIFF_MAX_PIXEL_RATIO).toBeGreaterThan(0);
    expect(VISUAL_DIFF_MAX_PIXEL_RATIO).toBeLessThanOrEqual(0.05);
  });
});
