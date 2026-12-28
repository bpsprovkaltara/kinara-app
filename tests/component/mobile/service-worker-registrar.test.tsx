import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { render } from '@testing-library/react';
import { ServiceWorkerRegistrar } from '@/presentation/components/mobile/service-worker-registrar';

const reload = mock(() => {});
let sw: EventTarget & { controller: object | null; register: () => Promise<EventTarget> };

beforeEach(() => {
  reload.mockClear();
  sw = Object.assign(new EventTarget(), { controller: null, register: async () => new EventTarget() });
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: sw });
  Object.defineProperty(window.location, 'reload', { configurable: true, value: reload });
});

describe('ServiceWorkerRegistrar', () => {
  it('pemasangan pertama tidak memuat ulang halaman; pembaruan sesudahnya memuat ulang sekali', () => {
    render(<ServiceWorkerRegistrar enabled />);
    sw.dispatchEvent(new Event('controllerchange'));
    expect(reload).not.toHaveBeenCalled();
    sw.dispatchEvent(new Event('controllerchange'));
    sw.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('halaman yang sudah dikendalikan dimuat ulang saat versi baru aktif', () => {
    sw.controller = {};
    render(<ServiceWorkerRegistrar enabled />);
    sw.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
