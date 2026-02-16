/**
 * NextAuth Type Extensions
 *
 * Extends NextAuth types to include custom fields.
 */

import 'next-auth';

declare module 'next-auth' {
  interface User {
    id: string;
    pegawai?: {
      id: string;
      nip: string;
      namaLengkap: string;
      jabatan: string;
      role: string;
      unitKerja?: {
        id: string;
        code: string;
        name: string;
      };
    };
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      image?: string;
      pegawai?: {
        id: string;
        nip: string;
        namaLengkap: string;
        jabatan: string;
        role: string;
        unitKerja?: {
          id: string;
          code: string;
          name: string;
        };
      };
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    pegawai?: any;
  }
}
