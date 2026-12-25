/**
 * Modul: page.tsx
 * Tanggung jawab: Mengarahkan `/` ke halaman pertama sesuai peran pengguna.
 */

import { redirect } from 'next/navigation';
import { getSafeSession } from '@/infrastructure/auth/safe-session';
import { landingPathForRole } from '@/shared/utils/landing-path';

export default async function HomePage() {
  const session = await getSafeSession();
  if (!session) {
    redirect('/login');
  }
  redirect(landingPathForRole(session.user?.pegawai?.role));
}
