import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { render, screen, waitFor } from '@testing-library/react';
import { listenForSso } from '@/presentation/lib/sso-handshake';

let session: { user: { id: string } } | null = null;
const redirectMock = mock((url: string): never => {
  throw Object.assign(new Error(`NEXT_REDIRECT:${url}`), { digest: `NEXT_REDIRECT;replace;${url};37;` });
});

mock.module('@/infrastructure/auth/safe-session', () => ({ getSafeSession: async () => session }));
mock.module('next/navigation', () => ({ redirect: redirectMock }));

const { default: SsoCompletePage } = await import('@/app/auth/sso/complete/page');

const RID = 'permintaan-tab-1';
const cleanupFns: (() => void)[] = [];
const closeAsli = window.close;
let closeMock: ReturnType<typeof mock>;
let replaceMock: ReturnType<typeof mock>;
let locationAsli: PropertyDescriptor | undefined;

beforeEach(() => {
  session = null;
  redirectMock.mockClear();
  closeMock = mock();
  replaceMock = mock();
  window.close = closeMock;
  locationAsli = Object.getOwnPropertyDescriptor(window, 'location');
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...window.location, replace: replaceMock },
  });
});

afterEach(() => {
  for (const fn of cleanupFns.splice(0)) fn();
  window.close = closeAsli;
  if (locationAsli) Object.defineProperty(window, 'location', locationAsli);
});

describe('Halaman /auth/sso/complete', () => {
  it('tanpa sesi mengalihkan ke tujuan tanpa mengabarkan keberhasilan', async () => {
    await expect(
      SsoCompletePage({ searchParams: Promise.resolve({ rid: RID, next: '/task?periode=2026' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/task?periode=2026');
    expect(redirectMock).toHaveBeenCalledWith('/task?periode=2026');
  });

  it('menolak rid tidak sah dan menolak next ke alamat luar', async () => {
    session = { user: { id: 'u-1' } };
    await expect(
      SsoCompletePage({ searchParams: Promise.resolve({ rid: 'pendek', next: '//jahat.example/x' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/');
    expect(redirectMock).toHaveBeenCalledWith('/');
  });

  it('dengan sesi sah: mengirim sso:done, menutup diri setelah ack, dan memberi tahu bila penutupan ditahan', async () => {
    session = { user: { id: 'u-1' } };
    const success = mock();
    cleanupFns.push(listenForSso({ isMine: (id) => id === RID, success, error: mock() }));

    render(await SsoCompletePage({ searchParams: Promise.resolve({ rid: RID, next: '/proyek' }) }));
    expect(screen.getByRole('status')).toBeTruthy();

    await waitFor(() => expect(success).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(closeMock).toHaveBeenCalledTimes(1));
    expect(replaceMock).not.toHaveBeenCalled();

    // Bila peramban menahan window.close(), tampilkan kartu ringkas + tautan sekunder.
    expect(await screen.findByRole('heading', { name: 'Berhasil masuk' })).toBeTruthy();
    expect(screen.getByText(/Aplikasi sudah terbuka di tab utama Anda/)).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Buka di tab ini' });
    expect(link.getAttribute('href')).toBe('/proyek');
  });

  it('melanjutkan ke tujuan di tab ini bila tidak ada balasan dalam 1 detik', async () => {
    session = { user: { id: 'u-1' } };
    render(await SsoCompletePage({ searchParams: Promise.resolve({ rid: RID, next: '/task' }) }));

    await Bun.sleep(1150);
    expect(closeMock).not.toHaveBeenCalled();
    expect(replaceMock).toHaveBeenCalledWith('/task');
  });

  it('pada galat: melapor ke tab pemulai tanpa butuh sesi dan menormalkan kode asing ke sso_denied', async () => {
    const error = mock();
    cleanupFns.push(listenForSso({ isMine: (id) => id === RID, success: mock(), error }));

    render(await SsoCompletePage({ searchParams: Promise.resolve({ rid: RID, next: '/task', error: 'no_access' }) }));
    await waitFor(() => expect(error).toHaveBeenCalledWith('no_access'));
    await waitFor(() => expect(closeMock).toHaveBeenCalledTimes(1));

    expect(await screen.findByRole('heading', { name: 'Belum berhasil masuk' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Kembali ke halaman masuk' }).getAttribute('href')).toBe(
      '/login?sso_error=no_access&next=%2Ftask',
    );
  });

  it('galat dengan kode tak dikenal jatuh ke sso_denied dan ke /login bila tidak dibalas', async () => {
    render(await SsoCompletePage({ searchParams: Promise.resolve({ rid: RID, error: 'asing' }) }));

    await Bun.sleep(1150);
    expect(replaceMock).toHaveBeenCalledWith('/login?sso_error=sso_denied');
  });
});
