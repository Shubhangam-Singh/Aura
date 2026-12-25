#!/usr/bin/env bash
# Secret scan. Uses gitleaks. Pass --staged to scan only what is about to be committed.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN="${GITLEAKS_BIN:-$(command -v gitleaks || true)}"
if [ -z "$BIN" ]; then
  VERSION=8.30.0
  DIR="${XDG_CACHE_HOME:-$HOME/.cache}/aura-gitleaks-$VERSION"
  if [ ! -x "$DIR/gitleaks" ]; then
    mkdir -p "$DIR"
    case "$(uname -s)-$(uname -m)" in
      Linux-x86_64) P=linux_x64 ;; Linux-aarch64) P=linux_arm64 ;;
      Darwin-arm64) P=darwin_arm64 ;; Darwin-x86_64) P=darwin_x64 ;;
      *) echo "Install gitleaks and set GITLEAKS_BIN" >&2; exit 1 ;;
    esac
    curl -fsSL "https://github.com/gitleaks/gitleaks/releases/download/v$VERSION/gitleaks_${VERSION}_$P.tar.gz" | tar -xz -C "$DIR" gitleaks
  fi
  BIN="$DIR/gitleaks"
fi
if [ "${1:-}" = "--staged" ]; then
  exec "$BIN" git --staged --redact --no-banner .
fi
exec "$BIN" git --redact --no-banner .
