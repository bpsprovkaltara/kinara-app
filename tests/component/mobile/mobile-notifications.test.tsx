import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const push = mock<(href: string) => void>(() => undefined);
let pathname = '/m/tugas';
let unreadCount = 2;

const notifications = [
  {
    id: 'n1', userId: 'u1', title: 'Penugasan baru', isRead: false, link: '/task', createdAt: new Date().toISOString(),
    message: 'Ketua tim mendelegasikan aktivitas baru kepada Anda. Buka Tugas saya untuk melihatnya.',
  },
  {
    id: 'n2', userId: 'u1', title: 'Proyek Selesai', isRead: true, link: null, createdAt: new Date().toISOString(),
    message: 'Proyek "Sensus" telah selesai.',
  },
];

const apiGet = mock(async (path: string, params?: Record<string, string>) => {
  if (path === '/notifications') {
    return { data: notifications.slice(0, Number(params?.limit ?? 10)), unreadCount };
  }
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});
const apiPatch = mock(async (path: string) => ({ data: { success: true, path } }));

mock.module('@/shared/lib/api-client', () => ({
  ApiError: Error,
  apiGet,
  apiPost: mock(),
  apiPatch,
  apiDelete: mock(),
}));
mock.module('next/navigation', () => ({ usePathname: () => pathname, useRouter: () => ({ push }) }));

const { MobileShell } = await import('@/presentation/components/mobile/mobile-shell');
const { default: NotifikasiPage } = await import('@/app/(mobile)/m/notifikasi/page');

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = mock(client.invalidateQueries.bind(client));
  client.invalidateQueries = invalidate as typeof client.invalidateQueries;
  return { ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>), invalidate };
}

beforeEach(() => {
  pathname = '/m/tugas';
  unreadCount = 2;
  push.mockClear();
  apiGet.mockClear();
  apiPatch.mockClear();
});

describe('kerangka mobile', () => {
  it('menandai tab aktif, menautkan versi web, dan menampilkan jumlah notifikasi belum dibaca', async () => {
    renderWithClient(<MobileShell><p>isi</p></MobileShell>);
    expect(screen.getByRole('link', { name: 'Tugas saya' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Hari ini' }).getAttribute('aria-current')).toBeNull();
    expect(screen.getByRole('link', { name: 'Keluar' }).getAttribute('href')).toBe('/auth/sso/logout');
    expect(screen.getByRole('link', { name: /Versi web/ }).getAttribute('href')).toBe('/dashboard');
    expect(screen.getByText('isi')).toBeTruthy();

    const bell = await screen.findByRole('link', { name: 'Notifikasi, 2 belum dibaca' });
    expect(bell.getAttribute('href')).toBe('/m/notifikasi');
    expect(apiGet).toHaveBeenCalledWith('/notifications', { limit: '1' });
  });

  it('lonceng tanpa angka saat semua sudah dibaca', async () => {
    unreadCount = 0;
    renderWithClient(<MobileShell><p>isi</p></MobileShell>);
    await waitFor(() => expect(apiGet).toHaveBeenCalled());
    expect(await screen.findByRole('link', { name: 'Notifikasi' })).toBeTruthy();
  });

  it('memuat ulang tugas dan notifikasi saat aplikasi kembali ke depan atau tersambung lagi', async () => {
    const { invalidate } = renderWithClient(<MobileShell><p>isi</p></MobileShell>);
    invalidate.mockClear();

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(invalidate).not.toHaveBeenCalled();

    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([['aktivitas'], ['notifications']]);

    invalidate.mockClear();
    act(() => { window.dispatchEvent(new Event('online')); });
    expect(invalidate).toHaveBeenCalledTimes(2);
  });
});

describe('halaman mobile Notifikasi', () => {
  it('menandai notifikasi dibaca lalu membuka Tugas saya untuk penugasan baru', async () => {
    renderWithClient(<NotifikasiPage />);
    const item = await screen.findByRole('button', { name: 'Belum dibaca: Penugasan baru' });
    expect(within(item).getByText(/mendelegasikan aktivitas baru/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Proyek Selesai' })).toBeTruthy();

    await act(async () => { fireEvent.click(item); });
    expect(apiPatch).toHaveBeenCalledWith('/notifications/n1/read', {});
    await waitFor(() => expect(push).toHaveBeenCalledWith('/m/tugas'));
  });

  it('notifikasi yang sudah dibaca dan tanpa tautan tidak memanggil API atau berpindah halaman', async () => {
    renderWithClient(<NotifikasiPage />);
    await act(async () => { fireEvent.click(await screen.findByRole('button', { name: 'Proyek Selesai' })); });
    expect(apiPatch).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('menandai semua dibaca', async () => {
    renderWithClient(<NotifikasiPage />);
    await act(async () => { fireEvent.click(await screen.findByRole('button', { name: 'Tandai semua dibaca' })); });
    expect(apiPatch).toHaveBeenCalledWith('/notifications', {});
  });
});
