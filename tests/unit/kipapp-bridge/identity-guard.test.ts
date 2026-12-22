import { describe, expect, it } from 'bun:test';
import {
  formatKipappProfileLabel,
  matchKipappIdentity,
} from '@/shared/kipapp-bridge/identity-guard';

describe('matchKipappIdentity (Identity Guard)', () => {
  it('mencocokkan berdasarkan kipappPegawaiId sebagai prioritas utama', () => {
    const result = matchKipappIdentity(
      {
        kipappPegawaiId: ' 119403 ',
        nip: '197712082000121002',
        nipBps: '340016185',
      },
      {
        kipappPegawaiId: '119403',
        nip: '197712082000121002',
        nipBps: '340016185',
        nama: 'Dr. Mustaqim',
        jabatan: 'Kepala BPS Provinsi',
        unitKerja: null,
      },
    );

    expect(result).toEqual({ matched: true, matchedBy: 'kipappPegawaiId' });
  });

  it('mencocokkan berdasarkan NIP 18 digit dengan normalisasi spasi ketika kipappPegawaiId belum terisi', () => {
    const result = matchKipappIdentity(
      {
        kipappPegawaiId: null,
        nip: '19771208 200012 1 002',
        nipBps: null,
      },
      {
        kipappPegawaiId: '119403',
        nip: ' 197712082000121002 ',
        nipBps: '340016185',
        nama: 'Dr. Mustaqim',
        jabatan: null,
        unitKerja: null,
      },
    );

    expect(result).toEqual({ matched: true, matchedBy: 'nip' });
  });

  it('mencocokkan berdasarkan nipBps ketika kipappPegawaiId dan nip tidak tersedia', () => {
    const result = matchKipappIdentity(
      {
        kipappPegawaiId: undefined,
        nip: '',
        nipBps: ' 340016185 ',
      },
      {
        kipappPegawaiId: null,
        nip: null,
        nipBps: '340016185',
        nama: 'Dr. Mustaqim',
        jabatan: null,
        unitKerja: null,
      },
    );

    expect(result).toEqual({ matched: true, matchedBy: 'nipBps' });
  });

  it('tidak pernah menganggap string kosong, spasi, atau null sebagai cocok', () => {
    const result = matchKipappIdentity(
      {
        kipappPegawaiId: '   ',
        nip: '',
        nipBps: null,
      },
      {
        kipappPegawaiId: '',
        nip: '   ',
        nipBps: null,
        nama: 'Kosong',
        jabatan: null,
        unitKerja: null,
      },
    );

    expect(result.matched).toBe(false);
    if (!result.matched) {
      expect(result.reason).toBe('MISSING_KINARA_IDENTITY');
    }
  });

  it('mengembalikan MISMATCH ketika profil KIPAPP milik pegawai lain', () => {
    const result = matchKipappIdentity(
      {
        kipappPegawaiId: '119403',
        nip: '197712082000121002',
        nipBps: '340016185',
      },
      {
        kipappPegawaiId: '999999',
        nip: '199205102015031001',
        nipBps: '340099999',
        nama: 'Pegawai Lain',
        jabatan: 'Statistisi',
        unitKerja: null,
      },
    );

    expect(result).toEqual({ matched: false, reason: 'MISMATCH' });
  });

  it('mengembalikan MISSING_KIPAPP_PROFILE ketika profil KIPAPP tidak memiliki identitas apapun', () => {
    const result = matchKipappIdentity(
      {
        kipappPegawaiId: '119403',
        nip: '197712082000121002',
        nipBps: '340016185',
      },
      {
        kipappPegawaiId: null,
        nip: '   ',
        nipBps: null,
        nama: 'Tanpa NIP',
        jabatan: null,
        unitKerja: null,
      },
    );

    expect(result).toEqual({ matched: false, reason: 'MISSING_KIPAPP_PROFILE' });
  });
});

describe('formatKipappProfileLabel', () => {
  it('memformat nama dan NIP akun KIPAPP aktif secara ringkas', () => {
    expect(
      formatKipappProfileLabel({
        kipappPegawaiId: '119403',
        nip: '197712082000121002',
        nipBps: '340016185',
        nama: 'Dr. Mustaqim',
        jabatan: null,
        unitKerja: null,
      }),
    ).toBe('Dr. Mustaqim (NIP 197712082000121002)');
  });

  it('memakai nipBps atau kipappPegawaiId sebagai fallback bila NIP 18 digit kosong', () => {
    expect(
      formatKipappProfileLabel({
        kipappPegawaiId: '119403',
        nip: null,
        nipBps: '340016185',
        nama: 'Andi Pratama',
        jabatan: null,
        unitKerja: null,
      }),
    ).toBe('Andi Pratama (NIP BPS 340016185)');
  });
});
