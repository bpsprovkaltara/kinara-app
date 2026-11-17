/**
 * Modul: Entity: AnggotaTim
 * Tanggung jawab: Model domain Anggota Tim — keanggotaan tim sebagai riwayat
 *   periode (ADR 0003). Immutable: setiap transisi mengembalikan instance
 *   baru, tidak pernah memutasi `props`.
 */

/** Asal keanggotaan: diinput manual lewat UI, atau diimpor dari KIPAPP tim_matriks. */
export type SumberKeanggotaanTim = "MANUAL" | "KIPAPP";

/**
 * Status lapangan keanggotaan (issue #54). `SESUAI` = kondisi lapangan sesuai
 * data; `TIDAK_AKTIF` = anggota tercatat di tim tapi tidak aktif di lapangan.
 * Murni catatan lapangan — tidak mengubah hak akses data tim.
 */
export type StatusKeanggotaanTim = "SESUAI" | "TIDAK_AKTIF";

export interface AnggotaTimProps {
  id: string;
  timId: string;
  pegawaiId: string;
  isKetua: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  /** Tanggal mulai keanggotaan (hari ini pada zona waktu unit kerja tim saat ditambahkan). */
  tanggalMulai: Date;
  /** Tanggal selesai keanggotaan. Terisi bersamaan dengan `deletedAt` — lihat invariant di `validate()`. */
  tanggalSelesai?: Date;
  sumber: SumberKeanggotaanTim;
  status: StatusKeanggotaanTim;
  catatan?: string;
  /** Pegawai yang terakhir mengubah status/catatan (issue #54). */
  statusDiubahOlehId?: string;
  /** Kapan status/catatan terakhir diubah (issue #54). */
  statusDiubahPada?: Date;
}

export class AnggotaTim {
  private props: AnggotaTimProps;

  constructor(props: AnggotaTimProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.timId || this.props.timId.trim().length === 0) {
      throw new Error("AnggotaTim timId is required");
    }
    if (!this.props.pegawaiId || this.props.pegawaiId.trim().length === 0) {
      throw new Error("AnggotaTim pegawaiId is required");
    }
    // Invariant riwayat periode (ADR 0003): tanggalSelesai dan deletedAt terisi
    // bersamaan (keanggotaan berakhir) atau keduanya kosong (masih aktif).
    // Rejected state: hanya salah satu terisi — dijaga juga oleh CHECK
    // constraint di database, divalidasi lagi di sini sebagai pertahanan lapis domain.
    const tanggalSelesaiKosong = this.props.tanggalSelesai === undefined || this.props.tanggalSelesai === null;
    const deletedAtKosong = this.props.deletedAt === undefined || this.props.deletedAt === null;
    if (tanggalSelesaiKosong !== deletedAtKosong) {
      throw new Error(
        "AnggotaTim invariant violated: tanggalSelesai and deletedAt must be both set or both empty",
      );
    }
  }

  get id(): string {
    return this.props.id;
  }
  get timId(): string {
    return this.props.timId;
  }
  get pegawaiId(): string {
    return this.props.pegawaiId;
  }
  get isKetua(): boolean {
    return this.props.isKetua;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
  get deletedAt(): Date | undefined {
    return this.props.deletedAt;
  }
  get tanggalMulai(): Date {
    return this.props.tanggalMulai;
  }
  get tanggalSelesai(): Date | undefined {
    return this.props.tanggalSelesai;
  }
  get sumber(): SumberKeanggotaanTim {
    return this.props.sumber;
  }
  get status(): StatusKeanggotaanTim {
    return this.props.status;
  }
  get catatan(): string | undefined {
    return this.props.catatan;
  }
  get statusDiubahOlehId(): string | undefined {
    return this.props.statusDiubahOlehId;
  }
  get statusDiubahPada(): Date | undefined {
    return this.props.statusDiubahPada;
  }

  get isDeleted(): boolean {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }

  update(
    updates: Partial<Omit<AnggotaTimProps, "id" | "createdAt">>,
  ): AnggotaTim {
    return new AnggotaTim({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): AnggotaTim {
    if (this.props.deletedAt) throw new Error("AnggotaTim is already deleted");
    return new AnggotaTim({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  /**
   * Keluarkan anggota: isi `tanggalSelesai` dan `deletedAt` bersamaan dengan
   * tanggal yang sama (ADR 0003) — baris tetap tersimpan sebagai riwayat,
   * bukan dihapus. `tanggalSelesai` dihitung pemanggil (zona waktu unit
   * kerja tim), bukan di sini, karena entity core tidak mengakses database.
   */
  end(tanggalSelesai: Date): AnggotaTim {
    if (this.props.deletedAt) throw new Error("AnggotaTim is already deleted");
    return new AnggotaTim({
      ...this.props,
      tanggalSelesai,
      deletedAt: tanggalSelesai,
      updatedAt: new Date(),
    });
  }

  toJSON(): AnggotaTimProps {
    return { ...this.props };
  }
}
