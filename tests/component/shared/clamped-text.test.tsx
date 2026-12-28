import { afterEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ClampedText } from '@/presentation/components/shared/clamped-text';

// happy-dom tidak menghitung tata letak: tinggi isi dan wadah diisi sendiri.
const asli = globalThis.ResizeObserver;
let amati: (() => void)[] = [];

function pasangTinggi(isi: number, wadah: number) {
  amati = [];
  globalThis.ResizeObserver = class {
    constructor(callback: () => void) { amati.push(callback); }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => isi });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => wadah });
}

const ukur = () => act(() => amati.forEach((callback) => callback()));

afterEach(() => {
  globalThis.ResizeObserver = asli;
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
  Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
});

describe('ClampedText', () => {
  it('membuka dan menutup teks yang terpotong lewat tombol', () => {
    pasangTinggi(120, 60);
    render(<ClampedText>Nama kegiatan yang sangat panjang</ClampedText>);
    ukur();
    const text = screen.getByText('Nama kegiatan yang sangat panjang');
    expect(text.className).toContain('line-clamp-3');

    const toggle = screen.getByRole('button', { name: 'Selengkapnya' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(text.className).not.toContain('line-clamp');
    expect(screen.getByRole('button', { name: 'Ringkas' }).getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Ringkas' }));
    expect(text.className).toContain('line-clamp-3');
  });

  it('tidak menampilkan tombol bila teks muat', () => {
    pasangTinggi(40, 40);
    render(<ClampedText lines={2}>Pendek</ClampedText>);
    ukur();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('teks yang bisa diketuk tetap terpisah dari tombol Selengkapnya', () => {
    pasangTinggi(120, 60);
    const onClick = mock(() => {});
    render(<ClampedText onClick={onClick}>Catatan harian</ClampedText>);
    ukur();
    fireEvent.click(screen.getByRole('button', { name: 'Selengkapnya' }));
    expect(onClick).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Catatan harian' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
