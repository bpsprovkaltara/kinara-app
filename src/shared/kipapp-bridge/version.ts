/**
 * Modul: Perbandingan versi semver jembatan KIPAPP.
 * Tanggung jawab: Memastikan versi ekstensi memenuhi batas minimum `minExtensionVersion`.
 */

const SEMVER_PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;

function parseSemver(version: string): [number, number, number] | null {
  const match = SEMVER_PATTERN.exec(version.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Bandingkan dua versi `major.minor.patch`. Mengembalikan -1, 0, atau 1; atau null bila format tidak valid. */
export function compareSemver(a: string, b: string): -1 | 0 | 1 | null {
  const parsedA = parseSemver(a);
  const parsedB = parseSemver(b);
  if (!parsedA || !parsedB) return null;

  for (let i = 0; i < 3; i += 1) {
    if (parsedA[i] > parsedB[i]) return 1;
    if (parsedA[i] < parsedB[i]) return -1;
  }

  return 0;
}

/** Kembalikan true hanya jika `current` valid dan >= `minimum`. */
export function isVersionAtLeast(current: string, minimum: string): boolean {
  const result = compareSemver(current, minimum);
  return result !== null && result >= 0;
}
