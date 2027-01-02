import { describe, expect, it } from 'bun:test';
import { render, screen } from '@testing-library/react';
import KebijakanPrivasiPage, { metadata } from '@/app/kebijakan-privasi/page';

describe('Halaman kebijakan privasi', () => {
  it('menjelaskan izin Google yang dipakai Kinara dan cara memutusnya', () => {
    render(<KebijakanPrivasiPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Kebijakan Privasi Kinara' })).toBeTruthy();
    for (const judul of ['Masuk dengan Google', 'Google Drive untuk bukti dukung', 'Memutus atau mencabut akses Google', 'Kontak']) {
      expect(screen.getByRole('heading', { level: 2, name: judul })).toBeTruthy();
    }
    const text = document.body.textContent ?? '';
    expect(text).toContain('drive.file');
    expect(text).toContain('lihat saja');
    expect(text).toContain('terenkripsi');
    expect(text).toContain('per tahun, bulan, proyek, dan kegiatan');
    expect(text).not.toContain('drive.readonly');
    expect(metadata.title).toBe('Kebijakan Privasi — Kinara');
  });

  it('menjelaskan data yang dibaca ekstensi KIPAPP dan penggunaan terbatasnya', () => {
    render(<KebijakanPrivasiPage />);
    const bagian = screen.getByRole('heading', { level: 2, name: 'Ekstensi Kinara KIPAPP Bridge' }).parentElement?.textContent ?? '';
    expect(bagian).toContain('tidak pernah dikirim ke Kinara');
    expect(bagian).toContain('hilang saat peramban ditutup');
    expect(bagian).toContain('hanya SKP triwulan, RK, dan IKI milik Anda sendiri');
    expect(bagian).toContain('bisa dilihat oleh Anda, Kepala, Bagian Umum, dan Super Admin');
    expect(bagian).toContain('Chrome Web Store User Data Policy');
  });

  it('menandai isian yang belum dikonfirmasi pengelola', () => {
    render(<KebijakanPrivasiPage />);
    const isian = Array.from(document.querySelectorAll('mark')).map((m) => m.textContent);
    expect(isian).toEqual(expect.arrayContaining(['[email kontak pengelola]', '[tanggal berlaku]']));
  });
});
