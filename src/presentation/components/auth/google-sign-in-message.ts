/**
 * Modul: pesan login Google di halaman /login.
 */

/** Pesan untuk `?error=` yang dikirim Auth.js setelah login Google gagal. */
export function googleSignInErrorMessage(code: string | null): string {
  if (!code) return "";
  if (code === "AccessDenied") {
    return "Akun Google ini belum terdaftar sebagai pegawai aktif di Kinara. Masuk dengan email dan password, atau hubungi admin.";
  }
  return "Login Google gagal. Silakan coba lagi atau masuk dengan email dan password.";
}
