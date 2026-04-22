/**
 * Shared Constants: Pegawai
 *
 * Dropdown options for Pegawai form fields.
 * These are BPS-specific organizational structures.
 */

export interface DropdownOption {
  value: string;
  label: string;
}

// ============================================================================
// JENIS JABATAN
// ============================================================================

export const JENIS_JABATAN_OPTIONS: DropdownOption[] = [
  { value: 'JPT', label: 'Jabatan Pimpinan Tinggi' },
  { value: 'ADMINISTRATOR', label: 'Administrator' },
  { value: 'PENGAWAS', label: 'Pengawas' },
  { value: 'PELAKSANA', label: 'Pelaksana' },
  { value: 'FUNGSIONAL', label: 'Fungsional' },
];

// ============================================================================
// JABATAN (per Jenis Jabatan)
// ============================================================================

export const JABATAN_OPTIONS: Record<string, DropdownOption[]> = {
  JPT: [
    { value: 'Kepala Dinas', label: 'Kepala Dinas' },
    { value: 'Kepala Badan', label: 'Kepala Badan' },
    { value: 'Deputi Bidang Statistik Sosial', label: 'Deputi Bidang Statistik Sosial' },
    { value: 'Deputi Bidang Statistik Produksi', label: 'Deputi Bidang Statistik Produksi' },
    { value: 'Deputi Bidang Statistik Distribusi', label: 'Deputi Bidang Statistik Distribusi' },
    { value: 'Deputi Bidang Neraca dan Analisis Statistik', label: 'Deputi Bidang Neraca dan Analisis Statistik' },
    { value: 'Deputi Bidang Metodologi dan Informasi Statistik', label: 'Deputi Bidang Metodologi dan Informasi Statistik' },
    { value: 'Inspektur Utama', label: 'Inspektur Utama' },
  ],
  ADMINISTRATOR: [
    { value: 'Kepala Biro', label: 'Kepala Biro' },
    { value: 'Kepala Pusat', label: 'Kepala Pusat' },
  ],
  PENGAWAS: [
    { value: 'Kepala Bagian', label: 'Kepala Bagian' },
    { value: 'Kepala Sub Direktorat', label: 'Kepala Sub Direktorat' },
    { value: 'Kepala Bidang', label: 'Kepala Bidang' },
  ],
  PELAKSANA: [
    { value: 'Kepala Sub Bagian', label: 'Kepala Sub Bagian' },
    { value: 'Kepala Seksi', label: 'Kepala Seksi' },
    { value: 'Staf', label: 'Staf' },
    { value: 'Pelaksana', label: 'Pelaksana' },
    { value: 'Staf Kurikulum', label: 'Staf Kurikulum' },
  ],
  FUNGSIONAL: [
    { value: 'Koordinator Statistik', label: 'Koordinator Statistik' },
    { value: 'Statistisi Ahli Utama', label: 'Statistisi Ahli Utama' },
    { value: 'Statistisi Ahli Madya', label: 'Statistisi Ahli Madya' },
    { value: 'Statistisi Ahli Muda', label: 'Statistisi Ahli Muda' },
    { value: 'Statistisi Ahli Pertama', label: 'Statistisi Ahli Pertama' },
    { value: 'Statistisi Penyelia', label: 'Statistisi Penyelia' },
    { value: 'Statistisi Mahir', label: 'Statistisi Mahir' },
    { value: 'Statistisi Terampil', label: 'Statistisi Terampil' },
    { value: 'Pranata Komputer', label: 'Pranata Komputer' },
  ],
};

// ============================================================================
// GOLONGAN (per Jenis Jabatan)
// ============================================================================

export const GOLONGAN_OPTIONS: Record<string, DropdownOption[]> = {
  JPT: [
    { value: 'IV/e', label: 'IV/e (Pembina Utama Madya)' },
    { value: 'IV/d', label: 'IV/d (Pembina Utama Muda)' },
    { value: 'IV/c', label: 'IV/c (Pembina Utama)' },
    { value: 'IV/b', label: 'IV/b (Pembina Tingkat I)' },
    { value: 'IV/a', label: 'IV/a (Pembina)' },
  ],
  ADMINISTRATOR: [
    { value: 'IV/d', label: 'IV/d (Pembina Utama Muda)' },
    { value: 'IV/c', label: 'IV/c (Pembina Utama)' },
    { value: 'IV/b', label: 'IV/b (Pembina Tingkat I)' },
    { value: 'IV/a', label: 'IV/a (Pembina)' },
    { value: 'III/d', label: 'III/d (Penata Tingkat I)' },
  ],
  PENGAWAS: [
    { value: 'IV/a', label: 'IV/a (Pembina)' },
    { value: 'III/d', label: 'III/d (Penata Tingkat I)' },
    { value: 'III/c', label: 'III/c (Penata)' },
    { value: 'III/b', label: 'III/b (Penata Muda Tingkat I)' },
  ],
  PELAKSANA: [
    { value: 'III/d', label: 'III/d (Penata Tingkat I)' },
    { value: 'III/c', label: 'III/c (Penata)' },
    { value: 'III/b', label: 'III/b (Penata Muda Tingkat I)' },
    { value: 'III/a', label: 'III/a (Penata Muda)' },
    { value: 'II/d', label: 'II/d (Pengatur Tingkat I)' },
  ],
  FUNGSIONAL: [
    { value: 'IV/d', label: 'IV/d (Pembina Utama Muda)' },
    { value: 'IV/c', label: 'IV/c (Pembina Utama)' },
    { value: 'IV/b', label: 'IV/b (Pembina Tingkat I)' },
    { value: 'IV/a', label: 'IV/a (Pembina)' },
    { value: 'III/d', label: 'III/d (Penata Tingkat I)' },
    { value: 'III/c', label: 'III/c (Penata)' },
    { value: 'III/b', label: 'III/b (Penata Muda Tingkat I)' },
    { value: 'III/a', label: 'III/a (Penata Muda)' },
  ],
};

// ============================================================================
// STATUS PEGAWAI
// ============================================================================

export const STATUS_PEGAWAI_OPTIONS: DropdownOption[] = [
  { value: 'AKTIF', label: 'Aktif' },
  { value: 'CUTI', label: 'Cuti' },
  { value: 'PENSIUN', label: 'Pensiun' },
  { value: 'PINDAH', label: 'Pindah' },
  { value: 'NON_AKTIF', label: 'Non-Aktif' },
];

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get available jabatan options based on jenis jabatan
 */
export function getJabatanOptions(jenisJabatan: string): DropdownOption[] {
  return JABATAN_OPTIONS[jenisJabatan] || [];
}

/**
 * Get available golongan options based on jenis jabatan
 */
export function getGolonganOptions(jenisJabatan: string): DropdownOption[] {
  return GOLONGAN_OPTIONS[jenisJabatan] || [];
}

/**
 * Validate if a jabatan is valid for the given jenis jabatan
 */
export function isValidJabatan(jenisJabatan: string, jabatan: string): boolean {
  const options = JABATAN_OPTIONS[jenisJabatan] || [];
  return options.some((opt) => opt.value === jabatan);
}

/**
 * Validate if a golongan is valid for the given jenis jabatan
 */
export function isValidGolongan(jenisJabatan: string, golongan: string): boolean {
  const options = GOLONGAN_OPTIONS[jenisJabatan] || [];
  return options.some((opt) => opt.value === golongan);
}
