#!/usr/bin/env bash
# The demo app must be recognisable, and must hold no server address or key. Usage: check-demo-apk.sh <built.apk> <copy to>
set -euo pipefail
apk="$1"
aapt=$(ls "$ANDROID_HOME"/build-tools/*/aapt | sort -V | tail -1)
info=$("$aapt" dump badging "$apk")
grep -q "package: name='[a-z0-9._]*\.demo'" <<<"$info" || { echo "wrong bundle ID"; exit 1; }
grep -q "application-label:'Aura Demo'" <<<"$info" || { echo "wrong name"; exit 1; }
dir=$(mktemp -d)
unzip -q "$apk" -d "$dir"
if grep -rlaE 'sb_(publishable|secret)_[A-Za-z0-9]{8}|[a-z0-9]{20}\.supabase\.co|eyJhbGciOi[A-Za-z0-9_-]{20}' "$dir"; then
  echo "a server address or key is inside"
  exit 1
fi
grep "uses-permission" <<<"$info" || true
cp "$apk" "$2"
ls -lh "$2"
