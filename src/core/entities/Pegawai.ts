/**
 * Domain Entity: Pegawai
 *
 * Core business entity representing an employee (Pegawai).
 * This is framework-agnostic and contains only business logic.
 */

export interface PegawaiProps {
  id: string;
  userId: string;
  unitKerjaId: string;
  role: string;
  nip: string;
  nipBps?: string;
  namaLengkap: string;
  email: string;
  nomorHp?: string;
  jabatan: string;
  jenisJabatan: string;
  golongan: string;
  eselon?: string;
  atasanId?: string;
  tanggalMasuk: Date;
  status: string;
  foto?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  // Relations (optional, populated when included)
  unitKerja?: { id: string; name: string; code: string };
  user?: { id: string; email: string; name: string; isActive?: boolean };
  atasan?: { id: string; namaLengkap: string; jabatan: string };
}

export class Pegawai {
  private props: PegawaiProps;

  constructor(props: PegawaiProps) {
    this.props = props;
    this.validate();
  }

  /**
   * Factory: rekonstruksi entitas dari record DB tanpa validasi.
   * Dipakai oleh repository layer saat memuat data persisted agar record lama
   * (NIP pra-migrasi, dll.) tidak melempar error konstruksi.
   */
  static fromRecord(props: PegawaiProps): Pegawai {
    const instance = Object.create(Pegawai.prototype) as Pegawai;
    // Akses private 'props' melalui type assertion karena reconstitution
    // tidak melalui constructor (bypass validate())
    (instance as unknown as { props: PegawaiProps }).props = props;
    return instance;
  }

  private validate(): void {
    if (!this.props.nip || this.props.nip.trim().length === 0) {
      throw new Error("NIP is required");
    }

    if (this.props.nip.trim().length !== 18) {
      throw new Error("NIP must be 18 digits");
    }

    if (this.props.nipBps && this.props.nipBps.trim().length !== 9) {
      throw new Error("NIP BPS must be 9 digits");
    }

    if (!this.props.namaLengkap || this.props.namaLengkap.trim().length === 0) {
      throw new Error("Nama lengkap is required");
    }

    if (!this.props.email || this.props.email.trim().length === 0) {
      throw new Error("Email is required");
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.props.email)) {
      throw new Error("Email format is invalid");
    }

    if (!this.props.jabatan || this.props.jabatan.trim().length === 0) {
      throw new Error("Jabatan is required");
    }
  }

  // Getters
  get id(): string { return this.props.id; }
  get userId(): string { return this.props.userId; }
  get unitKerjaId(): string { return this.props.unitKerjaId; }
  get role(): string { return this.props.role; }
  get nip(): string { return this.props.nip; }
  get nipBps(): string | undefined { return this.props.nipBps; }
  get namaLengkap(): string { return this.props.namaLengkap; }
  get email(): string { return this.props.email; }
  get nomorHp(): string | undefined { return this.props.nomorHp; }
  get jabatan(): string { return this.props.jabatan; }
  get jenisJabatan(): string { return this.props.jenisJabatan; }
  get golongan(): string { return this.props.golongan; }
  get eselon(): string | undefined { return this.props.eselon; }
  get atasanId(): string | undefined { return this.props.atasanId; }
  get tanggalMasuk(): Date { return this.props.tanggalMasuk; }
  get status(): string { return this.props.status; }
  get foto(): string | undefined { return this.props.foto; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get deletedAt(): Date | undefined { return this.props.deletedAt; }

  get isDeleted(): boolean {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }

  // Relations
  get unitKerja(): { id: string; name: string; code: string } | undefined {
    return this.props.unitKerja;
  }

  get user(): { id: string; email: string; name: string; isActive?: boolean } | undefined {
    return this.props.user;
  }

  get atasan(): { id: string; namaLengkap: string; jabatan: string } | undefined {
    return this.props.atasan;
  }

  // Business methods
  update(
    updates: Partial<Omit<PegawaiProps, "id" | "userId" | "createdAt">>,
  ): Pegawai {
    return new Pegawai({
      ...this.props,
      ...updates,
      updatedAt: new Date(),
    });
  }

  softDelete(): Pegawai {
    if (this.props.deletedAt) {
      throw new Error("Pegawai is already deleted");
    }

    return new Pegawai({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): Pegawai {
    if (!this.props.deletedAt) {
      throw new Error("Pegawai is not deleted");
    }

    return new Pegawai({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): PegawaiProps {
    return { ...this.props };
  }
}
