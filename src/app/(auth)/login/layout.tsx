/**
 * Modul: Layout halaman login
 * Tanggung jawab: Mengalihkan pengguna yang sudah masuk ke `/`, yang memilih halaman sesuai peran.
 * Diperiksa ke database: token pegawai yang tidak lagi layak masih terbaca di middleware, jadi
 * pengalihan dari sana melempar pengguna ke halaman depan dan menutup halaman login.
 */

import { redirect } from "next/navigation";
import { getSafeSession } from "@/infrastructure/auth/safe-session";

export default async function LoginLayout({ children }: { children: React.ReactNode }) {
  if (await getSafeSession()) redirect("/");
  return children;
}
