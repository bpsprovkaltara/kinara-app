/**
 * NextAuth Type Extensions
 *
 * Memperluas tipe NextAuth untuk menyertakan field kustom.
 * `SessionPegawai` adalah sumber tunggal shape pegawai di session/JWT.
 */

import 'next-auth';

/** Shape data Pegawai yang disimpan di dalam session dan JWT. */
export interface SessionPegawai {
  id: string;
  nip: string;
  nipBps?: string | null;
  kipappPegawaiId?: string | null;
  namaLengkap: string;
  jabatan: string;
  role: string;
  unitKerja?: {
    id: string;
    code: string;
    name: string;
  };
}

declare module 'next-auth' {
  interface User {
    id: string;
    pegawai?: SessionPegawai;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      image?: string;
      pegawai?: SessionPegawai;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    pegawai?: SessionPegawai;
    /** Hanya ada pada sesi dari SSO Accounts. */
    authMethod?: 'sso' | 'password';
    /** Batas absolut sesi SSO (epoch ms), ditetapkan saat masuk dan tidak pernah diperbarui. */
    ssoExpiresAt?: number;
    /** ID token mentah untuk keluar dari Accounts; tidak boleh sampai ke objek session. */
    idToken?: string;
  }
}
