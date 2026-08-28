/**
 * Modul: Port auth core.
 * Tanggung jawab: Identitas hasil autentikasi — subset struktural dari
 *   MobileIdentity (infra mobile-jwt) dan SessionPegawai (web). Core tidak
 *   boleh mengimpor tipe infrastructure, jadi bentuk field dideklarasikan di
 *   sini; infra wajib menjaga bentuknya tetap assignable ke interface ini.
 */

/** Identitas session tanpa password — hasil authenticateCredentials. */
export interface AuthIdentity {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  pegawai: {
    id: string;
    nip: string;
    namaLengkap: string;
    jabatan: string;
    role: string;
    unitKerja: { id: string; code: string; name: string };
  };
}
