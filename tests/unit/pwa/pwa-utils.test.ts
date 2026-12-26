import { describe, expect, it } from 'bun:test';
import {
  daysUntil,
  dueLabel,
  isIosDevice,
  shouldShowIosInstallHint,
  toLocalIsoDate,
} from '@/shared/utils/pwa';
import {
  catatAktivitasSchema,
  toCreateCatatanPayload,
} from '@/shared/validations/catat-aktivitas.validation';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';

describe('tanggal dan tenggat PWA mobile', () => {
  it('memformat tanggal lokal perangkat, bukan UTC', () => {
    expect(toLocalIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('menghitung selisih hari kalender dari tenggat tanggal UTC server', () => {
    const today = new Date(2026, 11, 24, 21, 0);
    expect(daysUntil('2026-12-24T00:00:00.000Z', today)).toBe(0);
    expect(daysUntil('2026-12-27T00:00:00.000Z', today)).toBe(3);
    expect(daysUntil('2026-12-20T00:00:00.000Z', today)).toBe(-4);
    expect(daysUntil('bukan-tanggal', today)).toBeNull();
  });

  it('memberi label dan nada tenggat yang sesuai', () => {
    const today = new Date(2026, 11, 24, 8, 0);
    expect(dueLabel(null, today)).toBeNull();
    expect(dueLabel('tidak valid', today)).toBeNull();
    expect(dueLabel('2026-12-22T00:00:00.000Z', today)).toEqual({ text: 'Lewat tenggat 2 hari', tone: 'danger' });
    expect(dueLabel('2026-12-24T00:00:00.000Z', today)).toEqual({ text: 'Tenggat hari ini', tone: 'warning' });
    expect(dueLabel('2026-12-25T00:00:00.000Z', today)).toEqual({ text: 'Tenggat besok', tone: 'warning' });
    expect(dueLabel('2026-12-31T00:00:00.000Z', today)).toEqual({ text: 'Tenggat 7 hari lagi', tone: 'neutral' });
  });
});

describe('deteksi pemasangan iPhone', () => {
  it('mengenali iPhone dan iPad (termasuk iPadOS yang mengaku Mac)', () => {
    expect(isIosDevice(IPHONE_UA)).toBe(true);
    expect(isIosDevice(MAC_UA, 5)).toBe(true);
    expect(isIosDevice(MAC_UA, 0)).toBe(false);
    expect(isIosDevice(ANDROID_UA, 5)).toBe(false);
  });

  it('menampilkan petunjuk hanya di iPhone yang belum terpasang dan belum ditutup', () => {
    const base = { userAgent: IPHONE_UA, maxTouchPoints: 5, standalone: false, dismissed: false };
    expect(shouldShowIosInstallHint(base)).toBe(true);
    expect(shouldShowIosInstallHint({ ...base, standalone: true })).toBe(false);
    expect(shouldShowIosInstallHint({ ...base, dismissed: true })).toBe(false);
    expect(shouldShowIosInstallHint({ ...base, userAgent: ANDROID_UA })).toBe(false);
  });
});

describe('validasi Catat aktivitas', () => {
  it('membuat payload aktivitas belum tertaut satu hari tanpa RK, kegiatan, siklus, atau kode', () => {
    const parsed = catatAktivitasSchema.parse({ name: '  Rapat Sakernas ', description: '  ', tanggal: '2026-12-24' });
    const payload = toCreateCatatanPayload(parsed);
    expect(payload).toEqual({ name: 'Rapat Sakernas', startDate: '2026-12-24', dueDate: '2026-12-24' });
    expect(payload).not.toHaveProperty('rkAnggotaId');
    expect(payload).not.toHaveProperty('code');
  });

  it('menyertakan keterangan yang diisi', () => {
    const parsed = catatAktivitasSchema.parse({ name: 'Entri data', description: ' 30 dokumen ', tanggal: '2026-12-24' });
    expect(toCreateCatatanPayload(parsed).description).toBe('30 dokumen');
  });

  it('menolak nama kosong dan tanggal yang bukan YYYY-MM-DD', () => {
    expect(catatAktivitasSchema.safeParse({ name: '   ', tanggal: '2026-12-24' }).success).toBe(false);
    expect(catatAktivitasSchema.safeParse({ name: 'Rapat', tanggal: '24/12/2026' }).success).toBe(false);
  });
});

describe('tujuan notifikasi di mobile', () => {
  it('membuka delegasi di Tugas saya, tautan /m di dalam aplikasi, dan halaman lain sebagai versi web', async () => {
    const { mobileNotificationHref } = await import('@/shared/utils/pwa');
    expect(mobileNotificationHref('/task')).toEqual({ href: '/m/tugas', inApp: true });
    expect(mobileNotificationHref('/task?view=kanban')).toEqual({ href: '/m/tugas', inApp: true });
    expect(mobileNotificationHref('/m/tugas')).toEqual({ href: '/m/tugas', inApp: true });
    expect(mobileNotificationHref('/proyek')).toEqual({ href: '/proyek', inApp: false });
    expect(mobileNotificationHref(null)).toBeNull();
    expect(mobileNotificationHref('https://lain.test')).toBeNull();
    expect(mobileNotificationHref('//lain.test/x')).toBeNull();
  });
});
