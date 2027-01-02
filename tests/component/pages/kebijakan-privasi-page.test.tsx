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
    expect(text).toContain('menyimpan ID dan alamat email akun Google itu');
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
    expect(bagian).toContain('membaca dan menyimpan data di KIPAPP');
    expect(bagian).toContain('membaca daftar Pelaksanaan di SKP Anda');
    expect(bagian).toContain('hanya SKP triwulan, RK, dan IKI milik Anda sendiri');
    expect(bagian).toContain('bisa dilihat oleh Anda, Kepala, Bagian Umum, dan Super Admin');
    expect(bagian).toContain('Chrome Web Store User Data Policy');
  });

  it('memuat pengelola, tanggal berlaku, masa simpan, dan kontak tanpa isian kosong', () => {
    render(<KebijakanPrivasiPage />);
    const text = document.body.textContent ?? '';
    expect(text).toContain('Berlaku sejak 4 Januari 2027');
    expect(text).toContain('dikelola oleh BPS Provinsi Kalimantan Utara');
    expect(text).toContain('tidak menghapusnya secara otomatis');
    expect(screen.getByRole('link', { name: 'bps6500@bps.go.id' }).getAttribute('href')).toBe('mailto:bps6500@bps.go.id');
    expect(text).not.toMatch(/\[[^\]]+\]/);
  });
});
