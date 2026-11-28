/**
 * Modul: Entity: SiklusPenugasan
 * Tanggung jawab: Model domain Siklus Penugasan — logika bisnis dan invariant.
 */

export interface SiklusPenugasanProps {
  id: string;
  timId: string;
  periodeKinerjaId?: string | null;
  jenis: string;
  startDate: Date;
  endDate: Date;
  status: string;
  releaseDeadline?: Date | null;
  /** Waktu rilis terjadwal; dikosongkan saat siklus benar-benar dirilis. */
  scheduledReleaseAt?: Date | null;
  releasedAt?: Date | null;
  releasedById?: string | null;
  catatanPenutupan?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  tim?: { id: string; name: string; isActive?: boolean };
  aktivitasCount?: number;
}

export class SiklusPenugasan {
  private props: SiklusPenugasanProps;

  constructor(props: SiklusPenugasanProps) {
    this.props = props;
    if (!props.timId) throw new Error('Tim ID wajib diisi');
    if (props.endDate < props.startDate) {
      throw new Error('Tanggal akhir siklus harus setelah tanggal mulai');
    }
  }

  get id() { return this.props.id; }
  get timId() { return this.props.timId; }
  /** false bila tim dimuat dan lampunya mati. undefined bila tim tidak dimuat. */
  get timIsActive() { return this.props.tim?.isActive; }
  get jenis() { return this.props.jenis; }
  get status() { return this.props.status; }
  get startDate() { return this.props.startDate; }
  get endDate() { return this.props.endDate; }
  get scheduledReleaseAt() { return this.props.scheduledReleaseAt ?? null; }

  canRelease(): boolean {
    return this.props.status === 'DRAFT';
  }

  /**
   * Jadwalkan rilis otomatis pada waktu `at`.
   * Hanya berlaku saat status DRAFT; `at` harus di masa depan.
   */
  scheduleRelease(at: Date): SiklusPenugasan {
    if (!this.canRelease()) throw new Error('Siklus tidak dapat dijadwalkan pada status ini');
    if (at <= new Date()) throw new Error('Waktu jadwal rilis harus di masa depan');
    return new SiklusPenugasan({
      ...this.props,
      scheduledReleaseAt: at,
      updatedAt: new Date(),
    });
  }

  canClose(): boolean {
    return this.props.status === 'DIRILIS' || this.props.status === 'BERJALAN';
  }

  release(releasedById: string | null): SiklusPenugasan {
    if (!this.canRelease()) throw new Error('Siklus tidak dapat dirilis pada status ini');
    return new SiklusPenugasan({
      ...this.props,
      status: 'DIRILIS',
      releasedAt: new Date(),
      releasedById,
      // Bersihkan jadwal rilis karena siklus sudah dirilis secara nyata
      scheduledReleaseAt: null,
      updatedAt: new Date(),
    });
  }

  close(catatanPenutupan?: string): SiklusPenugasan {
    if (!this.canClose()) throw new Error('Siklus tidak dapat ditutup pada status ini');
    return new SiklusPenugasan({
      ...this.props,
      status: 'DITUTUP',
      catatanPenutupan: catatanPenutupan ?? this.props.catatanPenutupan,
      updatedAt: new Date(),
    });
  }

  toJSON() {
    return {
      ...this.props,
      startDate: this.props.startDate.toISOString().slice(0, 10),
      endDate: this.props.endDate.toISOString().slice(0, 10),
      releaseDeadline: this.props.releaseDeadline?.toISOString() ?? null,
      scheduledReleaseAt: this.props.scheduledReleaseAt?.toISOString() ?? null,
      releasedAt: this.props.releasedAt?.toISOString() ?? null,
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
      deletedAt: this.props.deletedAt?.toISOString() ?? null,
    };
  }
}
