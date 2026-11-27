#!/bin/sh
set -e
cd "$(dirname "$0")"
export PATH="$PWD/.tools/node/bin:$PATH"
export DEMO_MODE=true
export COOKIE_SECURE=false

if [ ! -d node_modules ]; then
  npm install
fi

if [ ! -f .next/BUILD_ID ]; then
  npm run build
fi

exec npm start
