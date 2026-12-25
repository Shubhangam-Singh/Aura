#!/usr/bin/env bash
# Local only: make an existing account an admin. Sign in once first. Usage: scripts/make-admin.sh you@college.test
set -euo pipefail
email="${1:?usage: scripts/make-admin.sh <email>}"
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -v email="$email" <<'SQL'
insert into private.admins (user_id) select id from auth.users where lower(email) = lower(:'email') on conflict do nothing;
select count(*) as admins from private.admins;
SQL
