#!/usr/bin/env bash
# Bukti bahwa registry-ui adalah salinan registry @bps tanpa suntingan lokal:
# tarik ulang tiap primitif lalu bandingkan dengan git. Pohon kerja dipulihkan
# setelahnya, jadi aman dijalankan lokal asal registry-ui bersih.
set -euo pipefail
cd "$(dirname "$0")/.."

DIR=src/presentation/components/registry-ui
TOUCHED=("$DIR" package.json bun.lock src/shared/lib/utils.ts)

if [ -n "$(git status --porcelain -- "${TOUCHED[@]}")" ]; then
  echo "registry-check: ada perubahan di registry-ui/package.json/bun.lock; commit atau batalkan dulu." >&2
  exit 2
fi

# Nama item = nama berkas; button-variants.ts ikut item button.
names=()
for f in "$DIR"/*.tsx; do names+=("@bps/$(basename "$f" .tsx)"); done

restore() { git checkout -q -- package.json bun.lock "$DIR"; rm -f src/shared/lib/utils.ts; }
trap restore EXIT

bunx shadcn@4.22.1 add "${names[@]}" --yes --overwrite >/dev/null

if ! git diff --exit-code --stat -- "$DIR"; then
  echo "registry-check: registry-ui berbeda dari registry @bps (lihat docs/registry-ui.md)." >&2
  exit 1
fi
echo "registry-check: ${#names[@]} primitif identik dengan registry."
