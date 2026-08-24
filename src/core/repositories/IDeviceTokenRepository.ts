/**
 * Modul: Repository device token.
 * Tanggung jawab: Menyimpan token push tanpa mengekspos nilainya pada DTO keluaran.
 */

export type DevicePlatformValue = 'ANDROID';

export interface DeviceTokenPublicData {
  id: string;
  platform: DevicePlatformValue;
  updatedAt: Date;
}

export interface UpsertDeviceTokenInput {
  pegawaiId: string;
  token: string;
  platform: DevicePlatformValue;
}

export interface DeleteOwnedDeviceTokenInput {
  pegawaiId: string;
  token: string;
}

/** Kontrak persistence token perangkat yang selalu menerapkan scope kepemilikan saat hapus. */
export interface IDeviceTokenRepository {
  upsertForPegawai(input: UpsertDeviceTokenInput): Promise<DeviceTokenPublicData>;
  deleteOwnedToken(input: DeleteOwnedDeviceTokenInput): Promise<boolean>;
}
