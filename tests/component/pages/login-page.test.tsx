import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, mock, vi } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { reportSsoResult } from '@/presentation/lib/sso-handshake';
import { SSO_ERROR_MESSAGES, type SsoErrorCode } from '@/shared/config/accounts-sso';

let providers: Record<string, unknown> | null = null;
const signIn = mock(async () => ({ error: undefined, ok: true }));
const routerPush = mock();
const routerRefresh = mock();
mock.module('next-auth/react', () => ({ getProviders: async () => providers, signIn }));
mock.module('next/navigation', () => ({ useRouter: () => ({ push: routerPush, refresh: routerRefresh }) }));

const { default: LoginPage } = await import('@/app/(auth)/login/page');

const openAsli = window.open;
let openMock: ReturnType<typeof mock>;
let assignMock: ReturnType<typeof mock>;
let replaceMock: ReturnType<typeof mock>;
let locationAsli: PropertyDescriptor | undefined;
const cleanupFns: (() => void)[] = [];

async function renderLogin(searchParams: Record<string, string> = {}) {
  return render(await LoginPage({ searchParams: Promise.resolve(searchParams) }));
}

beforeEach(() => {
  vi.stubEnv('ACCOUNTS_SSO_ENABLED', 'false');
  providers = null;
  signIn.mockClear();
  routerPush.mockClear();
  routerRefresh.mockClear();
  openMock = mock((): object | null => ({}));
  assignMock = mock();
  replaceMock = mock();
  window.open = openMock as unknown as typeof window.open;
  locationAsli = Object.getOwnPropertyDescriptor(window, 'location');
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...window.location, assign: assignMock, replace: replaceMock, search: '' },
  });
});

afterEach(() => {
  for (const fn of cleanupFns.splice(0)) fn();
  vi.unstubAllEnvs();
  window.open = openAsli;
  if (locationAsli) Object.defineProperty(window, 'location', locationAsli);
});

describe('Halaman login: saat SSO mati', () => {
  it('menampilkan gambar tenun di peramban tanpa WebGL dan formulir lokal penuh', async () => {
    const { container } = await renderLogin();
    expect(container.querySelector('canvas')).toBeNull();
    expect(existsSync(`public${container.querySelector('picture img')?.getAttribute('src')}`)).toBe(true);
    expect(screen.getByLabelText('Email')).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Masuk dengan SSO BPS Kaltara' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Akses admin darurat' })).toBeNull();
  });

  it('setiap tautan punya tujuan', async () => {
    await renderLogin();
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/', '/kebijakan-privasi']);
  });

  it('tidak menampilkan tombol Google bila provider tidak didaftarkan server', async () => {
    providers = { credentials: { id: 'credentials' } };
    await renderLogin();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Masuk' })).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Masuk dengan Google' })).toBeNull();
  });

  it('menampilkan tombol Google dan memulai login Google ke halaman pertama sesuai peran', async () => {
    providers = { credentials: { id: 'credentials' }, google: { id: 'google' } };
    await renderLogin();
    fireEvent.click(await screen.findByRole('button', { name: 'Masuk dengan Google' }));
    expect(signIn).toHaveBeenCalledWith('google', { redirectTo: '/' });
  });

  it('menjelaskan akun Google yang belum terdaftar', async () => {
    await renderLogin({ error: 'AccessDenied' });
    expect((await screen.findByRole('alert')).textContent).toContain('belum terdaftar sebagai pegawai aktif');
  });

  it('membawa next yang valid sesudah masuk kata sandi dan menolak next ke alamat luar', async () => {
    await renderLogin({ next: '/proyek?tab=tim' });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@bps.go.id' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Rahasia123!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith('/proyek?tab=tim'));
    expect(routerRefresh).toHaveBeenCalledTimes(1);
  });

  it('mengabaikan next eksternal dan kembali ke / saat masuk kata sandi', async () => {
    await renderLogin({ next: '//jahat.example/curi' });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@bps.go.id' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Rahasia123!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith('/'));
  });
});

describe('Halaman login: saat SSO aktif', () => {
  beforeEach(() => {
    vi.stubEnv('ACCOUNTS_SSO_ENABLED', 'true');
  });

  it('menampilkan tombol SSO utama tanpa form email/kata sandi dan tanpa tombol Google', async () => {
    providers = { credentials: { id: 'credentials' }, google: { id: 'google' } };
    await renderLogin({ next: '/task?periode=2026' });

    expect(screen.getByRole('button', { name: 'Masuk dengan SSO BPS Kaltara' })).toBeTruthy();
    expect(screen.queryByLabelText('Email')).toBeNull();
    expect(screen.queryByLabelText('Password')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Masuk dengan Google' })).toBeNull();

    const darurat = screen.getByRole('link', { name: 'Akses admin darurat' });
    expect(darurat.getAttribute('href')).toBe('/login?local=1&next=%2Ftask%3Fperiode%3D2026');
  });

  it.each(['no_access', 'sso_denied', 'sso_unavailable'] as SsoErrorCode[])(
    'menampilkan pesan bahasa Indonesia untuk sso_error=%s',
    async (code) => {
      await renderLogin({ sso_error: code });
      expect(screen.getByRole('alert').textContent).toContain(SSO_ERROR_MESSAGES[code]);
    },
  );

  it('klik tombol SSO membuka tab penuh baru, menerima keberhasilan dari tab lain, dan menuju next milik sendiri', async () => {
    await renderLogin({ next: '/proyek' });

    fireEvent.click(screen.getByRole('button', { name: 'Masuk dengan SSO BPS Kaltara' }));
    expect(openMock).toHaveBeenCalledTimes(1);
    const [url, target, features] = openMock.mock.calls[0];
    expect(target).toBe('_blank');
    expect(features).toBeUndefined();
    const params = new URL(url, 'http://localhost').searchParams;
    const rid = params.get('rid')!;
    expect(params.get('mode')).toBe('tab');
    expect(params.get('next')).toBe('/proyek');
    expect(screen.getByRole('status').textContent).toContain('tab baru');

    // Galat dari requestId tab lain diabaikan.
    const ackLain = mock();
    cleanupFns.push(
      reportSsoResult(
        { requestId: 'rid-tab-lain-1234', next: '/login', error: 'no_access' },
        { ack: ackLain, stillOpen: mock(), noAck: mock() },
      ),
    );
    await Bun.sleep(40);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(ackLain).not.toHaveBeenCalled();

    // Galat milik tab ini tampil di kartu masuk.
    const ackGalat = mock();
    cleanupFns.push(
      reportSsoResult(
        { requestId: rid, next: '/login', error: 'sso_denied' },
        { ack: ackGalat, stillOpen: mock(), noAck: mock() },
      ),
    );
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain(SSO_ERROR_MESSAGES.sso_denied));
    expect(ackGalat).toHaveBeenCalledTimes(1);

    // Keberhasilan dari requestId mana pun mengarahkan ke next milik tab ini, bukan next pesan.
    const ackSukses = mock();
    cleanupFns.push(
      reportSsoResult(
        { requestId: 'rid-tab-b-999999', next: '/task', error: null },
        { ack: ackSukses, stillOpen: mock(), noAck: mock() },
      ),
    );
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/proyek'));
    expect(ackSukses).toHaveBeenCalledTimes(1);
  });

  it('jatuh ke tab yang sama bila pembukaan tab baru diblokir peramban', async () => {
    openMock.mockReturnValue(null);
    await renderLogin({ next: '/task' });

    fireEvent.click(screen.getByRole('button', { name: 'Masuk dengan SSO BPS Kaltara' }));
    expect(assignMock).toHaveBeenCalledWith('/auth/sso/start?mode=redirect&next=%2Ftask');
  });

  it('?local=1 membuka formulir kata sandi darurat tanpa tombol Google dan meneruskan next', async () => {
    providers = { credentials: { id: 'credentials' }, google: { id: 'google' } };
    await renderLogin({ local: '1', next: '/pegawai' });

    expect(screen.getByLabelText('Email')).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Masuk dengan Google' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Masuk dengan SSO BPS Kaltara' })).toBeNull();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@bps.go.id' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Rahasia123!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith('/pegawai'));
  });
});
