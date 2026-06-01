/**
 * Komponen: DevLoginHint
 * Menampilkan kredensial seed hanya di development — tidak dirender di production.
 */

const DEV_ACCOUNTS = [
  { role: "Admin (PPK)", email: "admin@kinara.dev", password: "Admin123!" },
  { role: "Ketua Tim", email: "ketua@kinara.dev", password: "Ketua123!" },
  { role: "Anggota", email: "anggota@kinara.dev", password: "Anggota123!" },
] as const;

/** Komponen: DevLoginHint. */
export function DevLoginHint() {
  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  return (
    <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
        Akun uji coba (development)
      </p>
      <ul className="mt-2 space-y-2">
        {DEV_ACCOUNTS.map((account) => (
          <li key={account.email} className="text-xs text-amber-950">
            <span className="font-medium">{account.role}:</span>{" "}
            <code className="rounded bg-white/70 px-1 py-0.5">{account.email}</code>
            {" / "}
            <code className="rounded bg-white/70 px-1 py-0.5">{account.password}</code>
          </li>
        ))}
      </ul>
    </div>
  );
}
