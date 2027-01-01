#!/usr/bin/env bash
# The real app must know the live server, and must hold no secret key and no test server. Usage: check-real-apk.sh <built.apk> <copy to>
set -euo pipefail
apk="$1"
id=$(node -p "require('./packages/shared/src/identity.json').bundleId")
url=$(sed -n 's/^EXPO_PUBLIC_SUPABASE_URL=//p' apps/mobile/live.env)
aapt=$(ls "$ANDROID_HOME"/build-tools/*/aapt | sort -V | tail -1)
info=$("$aapt" dump badging "$apk")
grep -q "package: name='$id'" <<<"$info" || { echo "wrong bundle ID"; exit 1; }
grep -q "application-label:'Aura'" <<<"$info" || { echo "wrong name"; exit 1; }
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
unzip -q "$apk" -d "$dir"
grep -rqaF "$url" "$dir/assets" || { echo "the live server is not inside"; exit 1; }
if grep -rlaE 'sb_secret_[A-Za-z0-9]{8}|eyJhbGciOi[A-Za-z0-9_-]{20}|127\.0\.0\.1:5432[0-9]' "$dir"; then
  echo "a secret key or a test server is inside"
  exit 1
fi
for abi in arm64-v8a armeabi-v7a x86_64; do
  if [ ! -s "$dir/lib/$abi/libreactnative.so" ] || [ ! -s "$dir/lib/$abi/libhermesvm.so" ]; then
    echo "the app's own code for $abi is missing"
    exit 1
  fi
done
cp "$apk" "$2"
ls -lh "$2"
