/** Modul: feature flag rollout kepemilikan profil pegawai oleh Menara. */

/** Hanya literal `true` yang mengaktifkan read-only; unset dan nilai lain fail ke mode legacy. */
export function isMenaraReadOnly(value = process.env.MENARA_READ_ONLY): boolean {
  return value === 'true';
}
