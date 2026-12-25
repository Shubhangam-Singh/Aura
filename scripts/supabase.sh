#!/usr/bin/env bash
# Thin wrapper so local and CI use the same flags.
# If public.ecr.aws is unreachable, set SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io
set -euo pipefail
cd "$(dirname "$0")/.."
export DO_NOT_TRACK=1
if [ "${1:-}" = "start" ]; then
  shift
  exec pnpm exec supabase start -x studio,imgproxy,logflare,vector,supavisor,postgres-meta "$@"
fi
exec pnpm exec supabase "$@"
