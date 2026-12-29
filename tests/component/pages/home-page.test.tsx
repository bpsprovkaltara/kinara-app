/** Halaman `/`: tamu melihat halaman depan, pengguna yang sudah masuk diarahkan sesuai peran. */
import { existsSync } from 'node:fs';
import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen } from '@testing-library/react';

const getSafeSession = mock();
mock.module('@/infrastructure/auth/safe-session', () => ({ getSafeSession }));
mock.module('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

const { default: HomePage } = await import('@/app/page');

describe('Halaman depan', () => {
  it('menampilkan ajakan masuk kepada tamu', async () => {
    getSafeSession.mockResolvedValueOnce(null);
    render(await HomePage());
    expect(screen.getByRole('heading', { level: 1, name: /Kerja setiap hari/ })).toBeTruthy();
    const links = screen.getAllByRole('link', { name: /^Masuk/ });
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/login', '/login', '/login']);
  });

  it('tetap menampilkan gambar tenun di peramban tanpa WebGL', async () => {
    getSafeSession.mockResolvedValueOnce(null);
    const { container } = render(await HomePage());
    expect(container.querySelector('canvas')).toBeNull();
    const files = [...container.querySelectorAll('picture > *')].map((node) => node.getAttribute('src') ?? node.getAttribute('srcset'));
    expect(files).toHaveLength(5);
    for (const file of files) expect(existsSync(`public${file}`)).toBe(true);
  });

  it('contohnya dapat dijalankan: jalur sasaran, tampilan, dan bukti', async () => {
    getSafeSession.mockResolvedValueOnce(null);
    render(await HomePage());
    fireEvent.click(screen.getByRole('button', { name: /Mendampingi metadata dinas/ }));
    expect(screen.getByText('Dinas dibina menyusun metadata')).toBeTruthy();
    for (const [view, sign] of [['Kalender', 'Senin'], ['Kanban', 'To-do'], ['Tabel', 'Pegawai']]) {
      fireEvent.click(screen.getByRole('button', { name: view }));
      expect(screen.getAllByText(sign).length).toBeGreaterThan(0);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Kirim bukti' }));
    expect(screen.getByRole('button', { name: 'Setujui sebagai ketua' })).toBeTruthy();
  });

  it.each([['PEGAWAI', '/task'], ['KEPALA', '/dashboard']])('mengarahkan %s ke %s', async (role, target) => {
    getSafeSession.mockResolvedValueOnce({ user: { pegawai: { role } } });
    await expect(HomePage()).rejects.toThrow(`REDIRECT:${target}`);
  });
});
