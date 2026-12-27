#!/bin/bash
# make-package.sh — packs SchulAsset for another school into one ZIP file.
#
# Run it in the project folder:
#     ./make-package.sh              # writes package/schulasset-VERSION.zip
#
# The project folder itself is not changed. The package contains the website, the database files,
# the Edge Functions and the setup guides. It does NOT contain:
#   - the address and key of the own Supabase project (supabase-config.js gets sample values)
#   - the own logo on the sign-in page (a neutral one takes its place)
#   - .claude/, openspec/ and all files that git ignores (working notes)

set -e
cd "$(dirname "$0")"

VERSION=$(grep -o '?v=[0-9A-Za-z-]*' login.html | head -1 | sed 's/^?v=//')
PROJECT=$(sed -n "s#^const SUPABASE_URL.*https://\([a-z0-9]*\)\.supabase\.co.*#\1#p" supabase-config.js)
if [ -z "$PROJECT" ]; then
  echo "STOP: no Supabase address found in supabase-config.js. Nothing was packed."; exit 1
fi

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT          # the temporary copy is always removed
COPY="$WORK/schulasset"
mkdir "$COPY"

# 1) Copy all files known to git, without the folders for development.
git ls-files -z . ':!.claude' ':!openspec' ':!.gitignore' ':!make-package.sh' | while IFS= read -r -d '' f; do
  mkdir -p "$COPY/$(dirname "$f")"
  cp -p "$f" "$COPY/$f"
done

# 2) Replace what belongs to the own school.
cp setup-images/neutral-logo.png "$COPY/schulasset_logo.png"
sed -E -e "s#^(const SUPABASE_URL .*)'https://[^']*'#\1'https://IHR-PROJEKT.supabase.co'#" \
       -e "s#^(const SUPABASE_ANON_KEY .*)'[^']*'#\1'sb_publishable_…'#" \
       supabase-config.js > "$COPY/supabase-config.js"

# 3) Stop if the own project is still named somewhere, or if a secret key got in.
FOUND=$(cd "$COPY" && grep -rlE "$PROJECT|sb_publishable_[A-Za-z0-9]{8}|sb_secret_[A-Za-z0-9]{8}" . || true)
if [ -n "$FOUND" ]; then
  echo "STOP: details of the own Supabase project in:"; echo "$FOUND"; echo "Nothing was packed."; exit 1
fi

# 4) Pack.
mkdir -p package
ZIP="$PWD/package/schulasset-$VERSION.zip"
rm -f "$ZIP"
(cd "$WORK" && zip -qrX "$ZIP" schulasset)
echo "Done: package/schulasset-$VERSION.zip ($(unzip -Z1 "$ZIP" | grep -vc '/$') files)"
