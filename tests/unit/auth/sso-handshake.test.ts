import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { listenForSso, openSsoTab, reportSsoResult } from '@/presentation/lib/sso-handshake';
import {
  isPasswordEmergencyOnly,
  SSO_CHANNEL_NAME,
  SSO_ERROR_MESSAGES,
  type SsoErrorCode,
} from '@/shared/config/accounts-sso';

const BroadcastChannelAsli = globalThis.BroadcastChannel;
const RID = 'permintaan-tab-1';
const tutup: (() => void)[] = [];

type JendelaTiruan = EventTarget & {
  open: ReturnType<typeof mock>;
  location: { assign: ReturnType<typeof mock> };
  localStorage: { setItem: (key: string, value: string) => void; removeItem: (key: string) => void };
};
let jendela: JendelaTiruan;

beforeEach(() => {
  const target = new EventTarget();
  jendela = Object.assign(target, {
    open: mock((): object | null => ({})),
    location: { assign: mock() },
    localStorage: {
      setItem: (key: string, newValue: string) =>
        target.dispatchEvent(Object.assign(new Event('storage'), { key, newValue })),
      removeItem() {},
    },
  });
  Object.assign(globalThis, { window: jendela });
});

afterEach(() => {
  for (const fn of tutup.splice(0)) fn();
  globalThis.BroadcastChannel = BroadcastChannelAsli;
  Reflect.deleteProperty(globalThis, 'window');
});

function tabMasuk(rid: string | null) {
  const on = { isMine: (id: string) => id === rid, success: mock(), error: mock() };
  tutup.push(listenForSso(on));
  return on;
}

function tabBaru(error: SsoErrorCode | null = null) {
  const on = { ack: mock(), stillOpen: mock(), noAck: mock() };
  tutup.push(reportSsoResult({ requestId: RID, next: '/task', error }, on));
  return on;
}

/** Penyimpanan diblokir, jadi hanya BroadcastChannel yang bekerja. */
const blokirPenyimpanan = () =>
  Object.defineProperty(jendela, 'localStorage', {
    get() {
      throw new DOMException('ditolak', 'SecurityError');
    },
  });

describe('kebijakan kata sandi dan kamus galat SSO', () => {
  it('isPasswordEmergencyOnly hanya menerima kosong, true, atau emergency_only', () => {
    expect(isPasswordEmergencyOnly(undefined)).toBe(false);
    expect(isPasswordEmergencyOnly('')).toBe(false);
    expect(isPasswordEmergencyOnly('true')).toBe(false);
    expect(isPasswordEmergencyOnly('emergency_only')).toBe(true);
    expect(() => isPasswordEmergencyOnly('false')).toThrow();
    expect(() => isPasswordEmergencyOnly('emergency')).toThrow();
  });

  it('menyediakan pesan bahasa Indonesia untuk ketiga kode galat SSO', () => {
    expect(SSO_ERROR_MESSAGES.no_access).toContain('belum terdaftar atau sedang tidak aktif');
    expect(SSO_ERROR_MESSAGES.sso_denied).toContain('dibatalkan atau kedaluwarsa');
    expect(SSO_ERROR_MESSAGES.sso_unavailable).toContain('tidak dapat dihubungi');
  });
});

describe('membuka login SSO', () => {
  it('memakai tab penuh baru dengan rid acak tanpa fitur popup', () => {
    const rid = openSsoTab('/task?periode=2026');
    expect(rid).toMatch(/^[0-9a-f]{32}$/);
    expect(openSsoTab(null)).not.toBe(rid);
    // Tanpa argumen ketiga: fitur jendela akan mengubahnya menjadi popup.
    expect(jendela.open.mock.calls[0]).toEqual([
      `/auth/sso/start?mode=tab&rid=${rid}&next=%2Ftask%3Fperiode%3D2026`,
      '_blank',
    ]);
    expect(jendela.location.assign).not.toHaveBeenCalled();
  });

  it('berpindah di tab yang sama bila tab baru diblokir', () => {
    jendela.open.mockReturnValue(null);
    expect(openSsoTab('/proyek')).toBeNull();
    expect(jendela.location.assign).toHaveBeenCalledWith('/auth/sso/start?mode=redirect&next=%2Fproyek');
  });
});

for (const [jalur, siapkan] of [
  ['BroadcastChannel', blokirPenyimpanan],
  ['localStorage', () => Reflect.set(globalThis, 'BroadcastChannel', undefined)],
  ['keduanya sekaligus', () => {}],
] as const) {
  describe(`jabat tangan lewat ${jalur}`, () => {
    beforeEach(() => void siapkan());

    it('keberhasilan diterima semua tab masuk dan tab baru menutup diri', async () => {
      const pemulai = tabMasuk(RID);
      const lain = tabMasuk(null);
      const baru = tabBaru();
      await Bun.sleep(50);
      expect(pemulai.success).toHaveBeenCalledTimes(1);
      expect(lain.success).toHaveBeenCalledTimes(1);
      expect(baru.ack).toHaveBeenCalledTimes(1);
      expect(baru.noAck).not.toHaveBeenCalled();
    });

    it('galat hanya diterima tab yang memulainya', async () => {
      const pemulai = tabMasuk(RID);
      const lain = tabMasuk('rid-tab-b');
      const baru = tabBaru('no_access');
      await Bun.sleep(50);
      expect(pemulai.error).toHaveBeenCalledWith('no_access');
      expect(lain.error).not.toHaveBeenCalled();
      expect(baru.ack).toHaveBeenCalledTimes(1);
    });
  });
}

describe('tab baru', () => {
  it('melanjutkan sendiri setelah 1 detik bila tidak ada balasan yang cocok', async () => {
    const lain = tabMasuk('rid-tab-b');
    const penyusup = new BroadcastChannel(SSO_CHANNEL_NAME);
    tutup.push(() => penyusup.close());
    const baru = tabBaru('no_access');
    penyusup.postMessage({ type: 'sso:ack', requestId: 'rid-tab-b' });
    await Bun.sleep(800);
    expect(baru.noAck).not.toHaveBeenCalled();
    await Bun.sleep(300);
    expect(baru.noAck).toHaveBeenCalledTimes(1);
    expect(baru.ack).not.toHaveBeenCalled();
    expect(lain.error).not.toHaveBeenCalled();
  });

  it('memberi tahu bila peramban menahan penutupan, tanpa membuka aplikasi kembar', async () => {
    tabMasuk(RID);
    const baru = tabBaru();
    await Bun.sleep(400);
    expect(baru.ack).toHaveBeenCalledTimes(1);
    expect(baru.stillOpen).toHaveBeenCalledTimes(1);
    expect(baru.noAck).not.toHaveBeenCalled();
  });

  it('laporan kedua dari mount ganda tetap dibalas', async () => {
    tabMasuk(RID);
    const batal = { ack: mock(), stillOpen: mock(), noAck: mock() };
    reportSsoResult({ requestId: RID, next: '/', error: null }, batal)();
    const baru = tabBaru();
    await Bun.sleep(50);
    expect(baru.ack).toHaveBeenCalledTimes(1);
  });
});

it('pesan asing di channel dan JSON rusak di storage diabaikan', async () => {
  const masuk = tabMasuk(RID);
  const penyusup = new BroadcastChannel(SSO_CHANNEL_NAME);
  tutup.push(() => penyusup.close());
  for (const pesan of [null, 'sso:done', { type: 'sso:done', ok: true }, { type: 'lain', requestId: RID, ok: true }]) {
    penyusup.postMessage(pesan);
  }
  jendela.dispatchEvent(Object.assign(new Event('storage'), { key: 'bps-sso-result', newValue: '{bukan-json' }));
  await Bun.sleep(50);
  expect(masuk.success).not.toHaveBeenCalled();
  expect(masuk.error).not.toHaveBeenCalled();
});
