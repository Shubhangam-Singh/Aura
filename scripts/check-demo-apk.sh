#!/usr/bin/env bash
# The demo app must be recognisable, and must hold no server address or key. Usage: check-demo-apk.sh <built.apk> <copy to>
set -euo pipefail
apk="$1"
if env | grep -E '^EXPO_PUBLIC_[A-Z_]*=.+' | cut -d= -f1 | grep .; then
  echo "a server setting was given to the build"
  exit 1
fi
if [ -f apps/mobile/.env ] || [ -f apps/mobile/.env.local ]; then
  echo "an .env file was there during the build"
  exit 1
fi
aapt=$(ls "$ANDROID_HOME"/build-tools/*/aapt | sort -V | tail -1)
info=$("$aapt" dump badging "$apk")
grep -q "package: name='[a-z0-9._]*\.demo'" <<<"$info" || { echo "wrong bundle ID"; exit 1; }
grep -q "application-label:'Aura Demo'" <<<"$info" || { echo "wrong name"; exit 1; }
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
unzip -q "$apk" -d "$dir"
wanted='sb_(publishable|secret)_[A-Za-z0-9]{8}|[a-z0-9]{20}\.supabase\.(co|in)|eyJhbGciOi[A-Za-z0-9_-]{20}|:5432[0-9]|https?://[A-Za-z0-9.-]+(:[0-9]+)?/(rest|auth|storage|realtime|functions)/v1'
if grep -rlaE "$wanted" "$dir"; then
  echo "a server address or key is inside"
  exit 1
fi
# A device loads the app's own code from the folder of its processor. Without it the app closes at once when opened.
for abi in arm64-v8a armeabi-v7a x86_64; do
  if [ ! -s "$dir/lib/$abi/libreactnative.so" ] || [ ! -s "$dir/lib/$abi/libhermesvm.so" ]; then
    echo "the app's own code for $abi is missing"
    exit 1
  fi
  echo "$abi: $(find "$dir/lib/$abi" -name '*.so' -size +0 | wc -l) libraries"
done
grep "uses-permission" <<<"$info" || true
cp "$apk" "$2"
ls -lh "$2"
