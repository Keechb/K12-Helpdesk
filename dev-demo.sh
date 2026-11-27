#!/bin/sh
set -e
cd "$(dirname "$0")"
export PATH="$PWD/.tools/node/bin:$PATH"
export DEMO_MODE=true
export COOKIE_SECURE=false

if [ ! -d node_modules ]; then
  npm install
fi

exec npm run dev
