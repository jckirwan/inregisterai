#!/bin/sh
# Writes .env for docker-compose.yml, with a draw key made here, so nobody types one.
#   ./setup.sh <the service's own host name> <the registry's address>
set -eu
cd "$(dirname "$0")"
if [ $# -ne 2 ]; then
  echo "Use: ./setup.sh draw.example.com https://registry.example.com" >&2
  exit 2
fi
if [ -e .env ]; then
  echo "There is a .env here already. To make a new key, change INREGISTER_DRAW_KEY in it: openssl rand -hex 32" >&2
  exit 1
fi
key="$(openssl rand -hex 32)"
umask 077
cat > .env <<END
DOMAIN=$1
INREGISTER_URL=$2
INREGISTER_DRAW_KEY=$key
# Only for a project on a hosted registry. It can change the design, so keep this file as safe as the registry's own.
INREGISTER_PROJECT_KEY=
END
echo "Wrote .env. Give your site INREGISTER_DRAW_KEY from it. Next: docker compose up -d"
