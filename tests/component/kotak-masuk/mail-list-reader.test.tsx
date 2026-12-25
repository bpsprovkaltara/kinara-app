import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen } from '@testing-library/react';
import { MailList } from '@/presentation/components/kotak-masuk/mail-list';
import { MailReader } from '@/presentation/components/kotak-masuk/mail-reader';
import type { MailDetailView, MailSummaryView } from '@/presentation/hooks/use-kotak-masuk';

const NOW = new Date('2026-12-25T04:00:00Z');
const items: MailSummaryView[] = [
  { uid: 12, from: { name: 'Subbag Umum (demo)', address: 'umum@contoh.bps.go.id' }, subject: 'Undangan Rapat', date: '2026-12-25T01:14:00Z', seen: false, hasAttachments: true, sizeBytes: 2000 },
  { uid: 11, from: { name: null, address: 'tim@contoh.bps.go.id' }, subject: 'Jadwal pengolahan', date: '2026-12-24T03:00:00Z', seen: true, hasAttachments: false, sizeBytes: 900 },
];

function list(overrides: Partial<React.ComponentProps<typeof MailList>> = {}) {
  const props: React.ComponentProps<typeof MailList> = {
    items, isLoading: false, isError: false, unreadCount: 1, filter: 'semua',
    onFilterChange: mock(), search: '', onSearchChange: mock(), selectedUid: null, onSelect: mock(), now: NOW,
    ...overrides,
  };
  return { props, ...render(<MailList {...props} />) };
}

describe('MailList', () => {
  it('menampilkan pengirim, perihal, waktu, tanda belum dibaca, dan lampiran', () => {
    list({ selectedUid: 12 });
    expect(screen.getByText('Subbag Umum (demo)')).toBeTruthy();
    expect(screen.getByText('tim@contoh.bps.go.id')).toBeTruthy();
    expect(screen.getByText('09.14')).toBeTruthy();
    expect(screen.getByText('Kemarin')).toBeTruthy();
    expect(screen.getAllByLabelText('Belum dibaca')).toHaveLength(1);
    expect(screen.getAllByText('Ada lampiran')).toHaveLength(1);
    expect(screen.getByRole('tab', { name: 'Belum dibaca · 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Undangan Rapat/ }).getAttribute('aria-current')).toBe('true');
  });

  it('memilih surel dan meneruskan pencarian', () => {
    const { props } = list();
    fireEvent.click(screen.getByRole('button', { name: /Jadwal pengolahan/ }));
    expect(props.onSelect).toHaveBeenCalledWith(11);
    fireEvent.change(screen.getByLabelText('Cari surel'), { target: { value: 'rapat' } });
    expect(props.onSearchChange).toHaveBeenCalledWith('rapat');
  });

  it('keadaan memuat, galat, kosong, dan tidak ada yang cocok', () => {
    const { rerender, props } = list({ isLoading: true });
    expect(screen.getByLabelText('Memuat surel')).toBeTruthy();
    rerender(<MailList {...props} isLoading={false} isError errorMessage="Server surel tidak dapat dihubungi." />);
    expect(screen.getByText('Server surel tidak dapat dihubungi.')).toBeTruthy();
    rerender(<MailList {...props} isLoading={false} items={[]} unreadCount={0} />);
    expect(screen.getByText('Kotak masuk kosong')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Belum dibaca' })).toBeTruthy();
    rerender(<MailList {...props} isLoading={false} items={[]} filter="belum-dibaca" />);
    expect(screen.getByText('Tidak ada surel yang cocok')).toBeTruthy();
    expect(screen.getByText('Semua surel sudah dibaca.')).toBeTruthy();
  });
});

const detail: MailDetailView = {
  uid: 12,
  from: { name: 'Subbag Umum (demo)', address: 'umum@contoh.bps.go.id' },
  to: [{ name: 'Pegawai Demo', address: 'pegawai@contoh.bps.go.id' }],
  cc: [{ name: null, address: 'ketua@contoh.bps.go.id' }],
  subject: 'Undangan Rapat',
  date: '2026-12-25T01:14:00Z',
  html: '<p>Mohon hadir</p><img src="https://tracker.test/p.gif">',
  text: 'Mohon hadir',
  attachments: [{ index: 1, filename: 'Undangan Rapat.pdf', mimeType: 'application/pdf', sizeBytes: 219_136 }],
};

describe('MailReader', () => {
  it('keadaan memuat, galat, dan belum memilih', () => {
    const { rerender } = render(<MailReader mail={undefined} isLoading webmailUrl={null} />);
    expect(screen.getByLabelText('Memuat surel')).toBeTruthy();
    rerender(<MailReader mail={undefined} isLoading={false} errorMessage="Surel tidak ditemukan" webmailUrl={null} />);
    expect(screen.getByText('Surel tidak ditemukan')).toBeTruthy();
    rerender(<MailReader mail={undefined} isLoading={false} webmailUrl={null} />);
    expect(screen.getByText('Pilih surel untuk dibaca')).toBeTruthy();
  });

  it('menampilkan kepala surel, iframe sandbox tanpa skrip, lampiran, dan tautan webmail', () => {
    render(<MailReader mail={detail} isLoading={false} webmailUrl="https://mail.contoh.bps.go.id/" />);
    expect(screen.getByRole('heading', { name: 'Undangan Rapat' })).toBeTruthy();
    expect(screen.getByText('SU')).toBeTruthy();
    expect(screen.getByText('Kepada: Pegawai Demo <pegawai@contoh.bps.go.id>')).toBeTruthy();
    expect(screen.getByText('Tembusan: ketua@contoh.bps.go.id')).toBeTruthy();
    const frame = screen.getByTitle('Isi surel');
    const sandbox = frame.getAttribute('sandbox') ?? '';
    expect(sandbox).not.toContain('allow-scripts');
    expect(sandbox).not.toContain('allow-same-origin');
    expect(frame.getAttribute('referrerpolicy')).toBe('no-referrer');
    const attachment = screen.getByRole('link', { name: /Undangan Rapat\.pdf/ });
    expect(attachment.getAttribute('href')).toBe('/api/v1/kotak-masuk/pesan/12/lampiran/1');
    expect(screen.getByText('214 KB · Unduh')).toBeTruthy();
    const webmail = screen.getByRole('link', { name: /Balas di webmail/ });
    expect(webmail.getAttribute('href')).toBe('https://mail.contoh.bps.go.id/');
    expect(webmail.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('surel teks polos ditampilkan tanpa iframe; tanpa webmail tidak ada tombol balas', () => {
    render(<MailReader mail={{ ...detail, html: null, text: 'Isi teks\nbaris dua', attachments: [] }} isLoading={false} webmailUrl={null} />);
    expect(screen.queryByTitle('Isi surel')).toBeNull();
    expect(screen.getByText(/Isi teks/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Balas di webmail/ })).toBeNull();
    expect(screen.queryByLabelText('Lampiran')).toBeNull();
  });

  it('surel tanpa isi tetap punya teks pengganti', () => {
    render(<MailReader mail={{ ...detail, html: null, text: null, attachments: [], to: [], cc: [] }} isLoading={false} webmailUrl={null} />);
    expect(screen.getByText('(surel tanpa isi)')).toBeTruthy();
  });
});
