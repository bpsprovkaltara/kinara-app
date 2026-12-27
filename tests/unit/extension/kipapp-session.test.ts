import { describe, expect, it } from 'bun:test';
import { createKipappSession, watchKipappAuth, type SentHeadersDetails } from '../../../extension/src/kipapp-session';

function fakeChrome() {
  const data: Record<string, unknown> = {};
  let listener: ((details: SentHeadersDetails) => void) | undefined;
  let registration: unknown[] = [];
  return {
    data,
    storage: {
      get: async (key: string) => ({ [key]: data[key] }),
      set: async (items: Record<string, unknown>) => void Object.assign(data, items),
      remove: async (key: string) => void delete data[key],
    },
    onSendHeaders: {
      addListener: (cb: (details: SentHeadersDetails) => void, ...rest: unknown[]) => {
        listener = cb;
        registration = rest;
      },
    },
    send: (details: SentHeadersDetails) => listener?.(details),
    registration: () => registration,
  };
}

const xAuth = (value: string, name = 'X-Auth') => [{ name, value }];

describe('sesi KIPAPP di ekstensi', () => {
  it('menangkap X-Auth dari halaman KIPAPP, apa pun besar kecil huruf headernya, dan bisa menghapusnya', async () => {
    const chrome = fakeChrome();
    const session = createKipappSession(chrome.storage);
    watchKipappAuth(chrome.onSendHeaders, session);

    expect(chrome.registration()).toEqual([{ urls: ['https://kipapp.bps.go.id/api/*'] }, ['requestHeaders']]);
    expect(await session.getAuthHeader()).toBeNull();

    chrome.send({ initiator: 'https://kipapp.bps.go.id', requestHeaders: xAuth('Bearer a.b.c', 'x-auth') });
    expect(await session.getAuthHeader()).toBe('Bearer a.b.c');

    await session.clear();
    expect(await session.getAuthHeader()).toBeNull();
  });

  it('mengabaikan permintaan dari asal lain, tanpa header, atau bukan Bearer', async () => {
    const chrome = fakeChrome();
    const session = createKipappSession(chrome.storage);
    watchKipappAuth(chrome.onSendHeaders, session);

    chrome.send({ initiator: 'chrome-extension://abc', requestHeaders: xAuth('Bearer a.b.c') });
    chrome.send({ initiator: 'https://evil.example', requestHeaders: xAuth('Bearer a.b.c') });
    chrome.send({ requestHeaders: xAuth('Bearer a.b.c') });
    chrome.send({ initiator: 'https://kipapp.bps.go.id' });
    chrome.send({ initiator: 'https://kipapp.bps.go.id', requestHeaders: xAuth('undefined') });

    expect(await session.getAuthHeader()).toBeNull();
  });
});
