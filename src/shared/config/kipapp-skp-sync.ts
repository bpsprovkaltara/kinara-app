/**
 * Modul: saklar peluncuran KIPAPP untuk pegawai (server saja, spec #223).
 *
 * `KIPAPP_SKP_SYNC` membuka Sinkron SKP (hanya membaca KIPAPP). `KIPAPP_KIRIM` membuka Kirim,
 * hapus Pelaksanaan, serta pembuatan RK Tambahan dan IKI (menulis ke KIPAPP). Keduanya terpisah
 * supaya membuka sinkron tidak ikut membuka penulisan.
 *
 * Isinya `all`, atau daftar NIP pegawai uji coba dipisah koma. Nilai lain, termasuk `off` dan
 * kosong, membuat fitur mati (fail closed). Daftar memakai NIP, bukan role: Super Admin melewati
 * banyak batas akses sehingga uji coba lewat role itu tidak memperlihatkan kesalahan izin.
 */
type Env = Record<string, string | undefined>;

function isOpenFor(setting: string | undefined, nip: string | null | undefined): boolean {
  const value = (setting ?? '').replace(/\s+/g, '');
  if (value.toLowerCase() === 'all') return true;
  const own = nip?.replace(/\s+/g, '');
  return Boolean(own) && value.split(',').includes(own as string);
}

export function isSkpSyncEnabled(nip: string | null | undefined, env: Env = process.env): boolean {
  return isOpenFor(env.KIPAPP_SKP_SYNC, nip);
}

/** Kirim butuh SKP yang tersinkron, jadi pegawai harus dibuka di kedua saklar. */
export function isKipappKirimEnabled(nip: string | null | undefined, env: Env = process.env): boolean {
  return isOpenFor(env.KIPAPP_KIRIM, nip) && isSkpSyncEnabled(nip, env);
}
