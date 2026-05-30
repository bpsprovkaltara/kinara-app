export function hasAdminRole(session: {
  user?: { pegawai?: { role?: string } };
} | null): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR';
}
