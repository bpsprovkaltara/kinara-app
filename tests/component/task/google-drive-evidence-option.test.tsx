import { afterEach, describe, expect, it, mock, vi } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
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

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('GoogleDriveEvidenceOption', () => {
  it('tidak tampil saat integrasi Drive mati atau status belum dimuat', () => {
    const { container, rerender } = render(wrap(
      <GoogleDriveEvidenceOption status={undefined} saveToDrive onSaveToDriveChange={() => undefined} />,
    ));
    expect(container.textContent).toBe('');
    rerender(wrap(
      <GoogleDriveEvidenceOption status={{ enabled: false, connection: null }} saveToDrive onSaveToDriveChange={() => undefined} />,
    ));
    expect(screen.queryByTestId('gdrive-option')).toBeNull();
  });

  it('mengajak menghubungkan atau menyambung ulang', () => {
    const { rerender } = render(wrap(
      <GoogleDriveEvidenceOption status={{ enabled: true, connection: null }} saveToDrive onSaveToDriveChange={() => undefined} />,
    ));
    const link = screen.getByRole('link', { name: 'Hubungkan Google Drive' });
    expect(link.getAttribute('href')).toBe(googleDriveConnectUrl('/task'));
    expect(googleDriveConnectUrl('/task?tab=papan')).toBe('/api/v1/google-drive/connect?returnTo=%2Ftask%3Ftab%3Dpapan');

    rerender(wrap(
      <GoogleDriveEvidenceOption
        status={{ enabled: true, connection: { ...connected.connection!, connected: false, status: 'ERROR' } }}
        saveToDrive
        onSaveToDriveChange={() => undefined}
      />,
    ));
    expect(screen.getByText(/Izin Google Drive kedaluwarsa/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sambungkan ulang' })).toBeTruthy();
  });

  it('menampilkan akun, peringatan tautan lihat saja, pilihan simpan, dan tombol putuskan', async () => {
    const onChange = mock((value: boolean) => value);
    const fetchMock = mock(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    render(wrap(<GoogleDriveEvidenceOption status={connected} saveToDrive onSaveToDriveChange={onChange} />));

    expect(screen.getByText(/pegawai@bps\.go\.id/)).toBeTruthy();
    expect(screen.getByText(/jangan unggah data pribadi/)).toBeTruthy();
    const checkbox = screen.getByRole('checkbox', { name: /Simpan berkas ke Google Drive saya/ });
    expect(checkbox.getAttribute('data-state')).toBe('checked');
    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledWith(false);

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

  it('tidak menyentuh URL tanpa parameter drive', () => {
    window.history.replaceState(null, '', '/task?tab=papan');
    render(wrap(<Probe />));
    expect(window.location.search).toBe('?tab=papan');
  });
});
