import { describe, expect, it } from 'bun:test';
import { getTeamColor } from '@/shared/utils/team-color';

describe('getTeamColor', () => {
  it('deterministik: kunci yang sama selalu mendapat warna yang sama', () => {
    expect(getTeamColor('tim-statistik-sosial')).toBe(getTeamColor('tim-statistik-sosial'));
  });

  it('selalu mengembalikan entri palet lengkap, termasuk untuk string kosong', () => {
    for (const key of ['', 'a', 'Tim Neraca', '🙂', 'x'.repeat(500)]) {
      const color = getTeamColor(key);
      expect(Object.keys(color).sort()).toEqual(['chipBg', 'chipBorder', 'chipText', 'dot', 'ring', 'spine']);
      expect(color.dot).toMatch(/^bg-[a-z]+-500$/);
    }
  });

  it('menyebar kunci berbeda ke beberapa warna palet', () => {
    const dots = new Set(Array.from({ length: 50 }, (_, i) => getTeamColor(`tim-${i}`).dot));
    expect(dots.size).toBeGreaterThan(3);
  });
});
