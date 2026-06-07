/**
 * Modul: Entity: LaporanBulanan
 * Tanggung jawab: Model domain Laporan Bulanan — snapshot kinerja bulanan
 *   per Tim atau Pegawai. Immutable: perubahan dikembalikan sebagai instance baru.
 *
 * Invariant bisnis:
 *   - scope TIM wajib timId, pegawaiId null.
 *   - scope PEGAWAI wajib pegawaiId, timId null.
 *   - bulan antara 1–12.
 */

export type LaporanScope = 'TIM' | 'PEGAWAI';
export type LaporanStatus = 'DRAFT' | 'FINAL';

export interface LaporanBulananProps {
  id: string;
  periodeKinerjaId?: string | null;
  siklusPenugasanId?: string | null;
  scope: LaporanScope;
  timId?: string | null;
  pegawaiId?: string | null;
  tahun: number;
  bulan: number;
  judul: string;
  status: LaporanStatus;
  totalAktivitas: number;
  aktivitasSelesai: number;
  persenPenyelesaian: number;
  totalProyek: number;
  snapshot: Record<string, unknown>;
  generatedById?: string | null;
  generatedAt: Date;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  // Relasi opsional untuk tampilan
  tim?: { id: string; name: string } | null;
  pegawai?: { id: string; namaLengkap: string; nip: string } | null;
  periode?: { id: string; name: string; year: number } | null;
}

export class LaporanBulanan {
  private props: LaporanBulananProps;

  constructor(props: LaporanBulananProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (this.props.scope === 'TIM' && !this.props.timId) {
      throw new Error('timId wajib diisi untuk scope TIM');
    }
    if (this.props.scope === 'PEGAWAI' && !this.props.pegawaiId) {
      throw new Error('pegawaiId wajib diisi untuk scope PEGAWAI');
    }
    if (this.props.bulan < 1 || this.props.bulan > 12) {
      throw new Error('Bulan harus antara 1 dan 12');
    }
    if (!this.props.judul || this.props.judul.trim().length === 0) {
      throw new Error('Judul laporan wajib diisi');
    }
  }

  get id() { return this.props.id; }
  get periodeKinerjaId() { return this.props.periodeKinerjaId ?? null; }
  get siklusPenugasanId() { return this.props.siklusPenugasanId ?? null; }
  get scope() { return this.props.scope; }
  get timId() { return this.props.timId ?? null; }
  get pegawaiId() { return this.props.pegawaiId ?? null; }
  get tahun() { return this.props.tahun; }
  get bulan() { return this.props.bulan; }
  get judul() { return this.props.judul; }
  get status() { return this.props.status; }
  get totalAktivitas() { return this.props.totalAktivitas; }
  get aktivitasSelesai() { return this.props.aktivitasSelesai; }
  get persenPenyelesaian() { return this.props.persenPenyelesaian; }
  get totalProyek() { return this.props.totalProyek; }
  get snapshot() { return this.props.snapshot; }
  get generatedById() { return this.props.generatedById ?? null; }
  get generatedAt() { return this.props.generatedAt; }
  get sortOrder() { return this.props.sortOrder; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }
  get deletedAt() { return this.props.deletedAt ?? null; }
  get isDeleted() { return !!this.props.deletedAt; }
  get tim() { return this.props.tim ?? null; }
  get pegawai() { return this.props.pegawai ?? null; }
  get periode() { return this.props.periode ?? null; }

  /**
   * Perbarui snapshot dan ringkasan denormalized — mengembalikan instance baru.
   * @param patch Perubahan yang ingin diterapkan.
   */
  update(patch: {
    snapshot?: Record<string, unknown>;
    totalAktivitas?: number;
    aktivitasSelesai?: number;
    persenPenyelesaian?: number;
    totalProyek?: number;
    judul?: string;
    status?: LaporanStatus;
    generatedById?: string | null;
    generatedAt?: Date;
  }): LaporanBulanan {
    return new LaporanBulanan({
      ...this.props,
      ...patch,
      updatedAt: new Date(),
    });
  }

  /** Soft delete — mengembalikan instance baru dengan deletedAt terisi. */
  softDelete(): LaporanBulanan {
    return new LaporanBulanan({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  toJSON() {
    return {
      id: this.props.id,
      periodeKinerjaId: this.props.periodeKinerjaId ?? null,
      siklusPenugasanId: this.props.siklusPenugasanId ?? null,
      scope: this.props.scope,
      timId: this.props.timId ?? null,
      pegawaiId: this.props.pegawaiId ?? null,
      tahun: this.props.tahun,
      bulan: this.props.bulan,
      judul: this.props.judul,
      status: this.props.status,
      totalAktivitas: this.props.totalAktivitas,
      aktivitasSelesai: this.props.aktivitasSelesai,
      persenPenyelesaian: this.props.persenPenyelesaian,
      totalProyek: this.props.totalProyek,
      snapshot: this.props.snapshot,
      generatedById: this.props.generatedById ?? null,
      generatedAt: this.props.generatedAt.toISOString(),
      sortOrder: this.props.sortOrder,
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
      deletedAt: this.props.deletedAt?.toISOString() ?? null,
      tim: this.props.tim ?? null,
      pegawai: this.props.pegawai ?? null,
      periode: this.props.periode ?? null,
    };
  }
}
