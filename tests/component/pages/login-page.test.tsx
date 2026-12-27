import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

let providers: Record<string, unknown> | null = null;
const signIn = mock(async () => undefined);
mock.module('next-auth/react', () => ({ getProviders: async () => providers, signIn }));
mock.module('next/navigation', () => ({ useRouter: () => ({ push: mock(), refresh: mock() }) }));

const { default: LoginPage } = await import('@/app/(auth)/login/page');

afterEach(() => {
  providers = null;
  signIn.mockClear();
  window.history.replaceState(null, '', '/');
});

describe('Halaman login: tampilan', () => {
  it('menampilkan gambar tenun di peramban tanpa WebGL', () => {
    const { container } = render(<LoginPage />);
    expect(container.querySelector('canvas')).toBeNull();
    expect(existsSync(`public${container.querySelector('picture img')?.getAttribute('src')}`)).toBe(true);
  });

  it('setiap tautan punya tujuan', () => {
    render(<LoginPage />);
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/', '/kebijakan-privasi']);
  });
});

describe('Halaman login: Google', () => {
  it('tidak menampilkan tombol Google bila provider tidak didaftarkan server', async () => {
    providers = { credentials: { id: 'credentials' } };
    render(<LoginPage />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Masuk' })).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Masuk dengan Google' })).toBeNull();
  });

  it('menampilkan tombol Google dan memulai login Google ke halaman pertama sesuai peran', async () => {
    providers = { credentials: { id: 'credentials' }, google: { id: 'google' } };
    render(<LoginPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Masuk dengan Google' }));
    expect(signIn).toHaveBeenCalledWith('google', { redirectTo: '/' });
  });

  it('menjelaskan akun Google yang belum terdaftar', async () => {
    window.history.replaceState(null, '', '/login?error=AccessDenied');
    render(<LoginPage />);
    expect((await screen.findByRole('alert')).textContent).toContain('belum terdaftar sebagai pegawai aktif');
  });
});
