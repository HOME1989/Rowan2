#!/bin/sh
# Joins the runtime pieces. Run after editing anything in client/.
set -e
cd "$(dirname "$0")"
cat client/backend-server.js client/core.js > public/runtime.js
cat client/backend-base44.js client/core.js > base44/runtime.js 2>/dev/null || true
echo built
