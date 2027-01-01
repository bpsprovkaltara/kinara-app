import { afterEach, describe, expect, it, mock, vi } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { GoogleDriveEvidenceOption } from '@/presentation/components/task/google-drive-evidence-option';
import {
  googleDriveConnectUrl,
  useGoogleDriveOutcomeToast,
  type GoogleDriveStatusResponse,
} from '@/presentation/hooks/use-google-drive';

function wrap(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const connected: GoogleDriveStatusResponse = {
  enabled: true,
  connection: { connected: true, status: 'ACTIVE', googleEmail: 'pegawai@bps.go.id', connectedAt: '2026-12-24T00:00:00Z' },
};

/** Jawaban server untuk pegawai yang belum pernah menghubungkan Drive. */
const neverConnected = { connected: false, status: null, googleEmail: null, connectedAt: null };

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('GoogleDriveEvidenceOption', () => {
  it('tidak tampil saat integrasi Drive mati atau status belum dimuat', () => {
    const { container, rerender } = render(wrap(
      <GoogleDriveEvidenceOption status={undefined} />,
    ));
    expect(container.textContent).toBe('');
    rerender(wrap(
      <GoogleDriveEvidenceOption status={{ enabled: false, connection: null }} />,
    ));
    expect(screen.queryByTestId('gdrive-option')).toBeNull();
  });

  it('mengajak menghubungkan atau menyambung ulang', () => {
    const { rerender } = render(wrap(
      <GoogleDriveEvidenceOption status={{ enabled: true, connection: neverConnected }} />,
    ));
    const link = screen.getByRole('link', { name: 'Hubungkan Google Drive' });
    expect(screen.queryByText(/kedaluwarsa/)).toBeNull();
    expect(link.getAttribute('href')).toBe(googleDriveConnectUrl('/task'));
    expect(googleDriveConnectUrl('/task?tab=papan')).toBe('/api/v1/google-drive/connect?returnTo=%2Ftask%3Ftab%3Dpapan');

    rerender(wrap(
      <GoogleDriveEvidenceOption
        status={{ enabled: true, connection: { ...connected.connection!, connected: false, status: 'ERROR' } }}
      />,
    ));
    expect(screen.getByText(/Izin Google Drive kedaluwarsa/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sambungkan ulang' })).toBeTruthy();
  });

  it('menampilkan akun, peringatan tautan lihat saja, dan tombol putuskan', async () => {
    const fetchMock = mock(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    render(wrap(<GoogleDriveEvidenceOption status={connected} />));

    expect(screen.getByText(/pegawai@bps\.go\.id/)).toBeTruthy();
    expect(screen.getByText(/jangan unggah data pribadi/)).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Putuskan' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url)).toEndWith('/api/v1/google-drive');
    expect(init.method).toBe('DELETE');
  });
});

describe('useGoogleDriveOutcomeToast', () => {
  function Probe() {
    useGoogleDriveOutcomeToast();
    return null;
  }

  it('membersihkan ?drive= dari URL tanpa membuang query lain', async () => {
    window.history.replaceState(null, '', '/task?tab=papan&drive=terhubung');
    render(wrap(<Probe />));
    await waitFor(() => expect(window.location.search).toBe('?tab=papan'));
  });

  it('menjelaskan akun yang sudah dipakai pegawai lain', async () => {
    const error = vi.spyOn(toast, 'error');
    window.history.replaceState(null, '', '/task?drive=akun-dipakai');
    render(wrap(<Probe />));
    await waitFor(() => expect(error).toHaveBeenCalledWith('Akun Google Drive ini sudah dipakai pegawai lain. Pilih akun lain.'));
    error.mockRestore();
  });

  it('tidak menyentuh URL tanpa parameter drive', () => {
    window.history.replaceState(null, '', '/task?tab=papan');
    render(wrap(<Probe />));
    expect(window.location.search).toBe('?tab=papan');
  });
});
