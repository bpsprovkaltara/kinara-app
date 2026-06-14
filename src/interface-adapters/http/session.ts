import { AuthorizationError } from "@/application/errors/AuthorizationError";

/**
 * Modul: HTTP session helper.
 * Tanggung jawab: Mengambil identitas Pegawai dari session NextAuth pada
 *   boundary HTTP, sebelum route memanggil use case atau policy.
 */

export function getPegawaiIdFromSession(session: unknown): string | null {
  const candidate = session as { user?: { pegawai?: { id?: unknown } } } | null | undefined;
  const pegawaiId = candidate?.user?.pegawai?.id;

  return typeof pegawaiId === "string" && pegawaiId.length > 0 ? pegawaiId : null;
}

/** Mengharuskan session membawa Pegawai ID, atau lempar error 403 terpetakan. */
export function requirePegawaiId(session: unknown): string {
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) throw new AuthorizationError("Pegawai tidak ditemukan di session");

  return pegawaiId;
}
