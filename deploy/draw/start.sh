#!/bin/sh
# Starts the drawing service from the settings a host gives, once they are safe to go live with.
#   INREGISTER_DRAW_KEY      the key the site shows. At least 32 characters
#   INREGISTER_URL           the registry to follow, with /p/<name> for a project
#   INREGISTER_PROJECT_KEY   for a project on a hosted registry
#   INREGISTER_DEFINITION    a web/definition.json in the container, to use in place of a registry
#   INREGISTER_DRAW_HOST     the name it is asked by. Left out, the one Render or Fly.io gave it
#   PORT                     where it listens. Default 8080
set -eu
cd "$(dirname "$0")"

host="${INREGISTER_DRAW_HOST:-${RENDER_EXTERNAL_HOSTNAME:-${FLY_APP_NAME:+$FLY_APP_NAME.fly.dev}}}"
set -- --port "${PORT:-8080}" --hosted "$host" --listen 0.0.0.0
if [ -n "${INREGISTER_URL:-}" ]; then set -- --follow "$INREGISTER_URL" "$@"; fi
if [ -n "${INREGISTER_DEFINITION:-}" ]; then set -- "$INREGISTER_DEFINITION" "$@"; fi

node cli.mjs draw "$@" --check
exec node cli.mjs draw "$@"
