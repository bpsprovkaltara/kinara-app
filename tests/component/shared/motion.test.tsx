/**
 * Kelas gerak Kinara (shared/motion.ts), hook reduced-motion, collapsible beranimasi,
 * dan header grup tim yang memudarkan baris hanya setelah interaksi pengguna.
 */
import { afterEach, describe, expect, it } from 'bun:test';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useState } from 'react';
import { staggerStyle, FADE_IN } from '@/presentation/components/shared/motion';
import { usePrefersReducedMotion } from '@/presentation/hooks/use-prefers-reduced-motion';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/presentation/components/ui/collapsible';
import { TimGroupHeader } from '@/presentation/components/task/tim-group-header';

const originalMatchMedia = window.matchMedia;

/** matchMedia palsu yang bisa memicu event `change`. */
function installMatchMedia(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  window.matchMedia = ((query: string) => ({
    get matches() {
      return matches;
    },
    media: query,
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
  })) as unknown as typeof window.matchMedia;
  return (next: boolean) => {
    matches = next;
    listeners.forEach((cb) => cb());
  };
}

afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

describe('staggerStyle', () => {
  it('memberi jeda 40ms per item dan berhenti di item ke-6', () => {
    expect(staggerStyle(0)).toEqual({ animationDelay: '0ms' });
    expect(staggerStyle(1)).toEqual({ animationDelay: '40ms' });
    expect(staggerStyle(5)).toEqual({ animationDelay: '200ms' });
    expect(staggerStyle(20)).toEqual({ animationDelay: '200ms' });
    expect(staggerStyle(-3)).toEqual({ animationDelay: '0ms' });
  });
});

describe('usePrefersReducedMotion', () => {
  it('mengikuti preferensi sistem dan perubahannya', () => {
    const setReduced = installMatchMedia(false);
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(false);
    act(() => setReduced(true));
    expect(result.current).toBe(true);
  });
});

describe('CollapsibleContent', () => {
  it('memakai animasi tinggi Radix dan tetap menerima className pemanggil', () => {
    render(
      <Collapsible defaultOpen>
        <CollapsibleTrigger>Rincian</CollapsibleTrigger>
        <CollapsibleContent className="pb-1">Isi rincian</CollapsibleContent>
      </Collapsible>,
    );
    const content = screen.getByText('Isi rincian');
    expect(content.className).toContain('data-[state=open]:animate-collapsible-down');
    expect(content.className).toContain('data-[state=closed]:animate-collapsible-up');
    expect(content.className).toContain('overflow-hidden');
    expect(content.className).toContain('pb-1');
  });
});

describe('TimGroupHeader', () => {
  function Harness() {
    const [open, setOpen] = useState(true);
    return (
      <table>
        <tbody>
          <TimGroupHeader timName="Tim Uji" colorKey="tim-1" count={1} open={open} onOpenChange={setOpen} colSpan={2}>
            <tr>
              <td>Baris aktivitas</td>
            </tr>
          </TimGroupHeader>
        </tbody>
      </table>
    );
  }

  it('tidak memudarkan baris saat render awal, lalu memudarkannya setelah grup dibuka ulang', () => {
    render(<Harness />);
    const header = screen.getByRole('button', { name: /Tim Uji/ });
    expect(screen.getByText('Baris aktivitas').closest('tr')?.className ?? '').not.toContain('animate-in');

    fireEvent.click(header);
    expect(screen.queryByText('Baris aktivitas')).toBeNull();
    expect(header.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(header);
    expect(screen.getByText('Baris aktivitas').closest('tr')?.className).toContain(FADE_IN.split(' ')[0]);
  });
});
