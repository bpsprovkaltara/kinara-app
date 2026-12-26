import { afterEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { InstallPrompt } from '@/presentation/components/mobile/install-prompt';
import { IOS_INSTALL_HINT_DISMISSED_KEY } from '@/shared/utils/pwa';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const originalUserAgent = navigator.userAgent;

function setUserAgent(value: string) {
  Object.defineProperty(navigator, 'userAgent', { value, configurable: true });
}

afterEach(() => {
  setUserAgent(originalUserAgent);
  window.localStorage.clear();
});

describe('ajakan pasang Kinara', () => {
  it('menampilkan petunjuk Tambah ke Layar Utama di iPhone dan mengingat saat ditutup', () => {
    setUserAgent(IPHONE_UA);
    render(<InstallPrompt />);

    expect(screen.getByRole('note', { name: 'Cara memasang Kinara di iPhone' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup petunjuk pemasangan' }));
    expect(screen.queryByRole('note')).toBeNull();
    expect(window.localStorage.getItem(IOS_INSTALL_HINT_DISMISSED_KEY)).toBe('1');
  });

  it('menampilkan tombol Pasang Kinara saat peramban Android menawarkan pemasangan', async () => {
    render(<InstallPrompt />);
    expect(screen.queryByRole('button', { name: 'Pasang Kinara' })).toBeNull();

    const prompt = mock(async () => undefined);
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Pasang Kinara' }));
    });
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Pasang Kinara' })).toBeNull();
  });
});
