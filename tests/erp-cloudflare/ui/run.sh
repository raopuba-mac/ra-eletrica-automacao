#!/usr/bin/env bash
set -euo pipefail
test "${GCLOUD_PROJECT}" = demo-ra-erp-cloudflare
test "${FIRESTORE_EMULATOR_HOST}" = 127.0.0.1:8080
test "${FIREBASE_AUTH_EMULATOR_HOST}" = 127.0.0.1:9099
test "${GITHUB_REF_NAME}" = test/ra-erp-cloudflare-isolado
# Only localhost, build/test fixtures, no remote Cloudflare credentials.
unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY GOOGLE_APPLICATION_CREDENTIALS FIREBASE_SERVICE_ACCOUNT_KEY GEMINI_API_KEY SUPABASE_SECRET_KEY SUPABASE_SERVICE_ROLE_KEY CRON_SECRET
export CI=true WRANGLER_SEND_METRICS=false
"${RA_TOOL_DIR}/node_modules/.bin/wrangler" dev --local --ip 127.0.0.1 --port 8787 --config tests/erp-cloudflare/ui/wrangler.json > /tmp/ra-sandbox-worker.log 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true; tail -50 /tmp/ra-sandbox-worker.log' EXIT
for i in $(seq 1 60); do
  if curl -fsS --max-time 5 http://127.0.0.1:8787/api/__sandbox_health >/dev/null; then break; fi
  if ! kill -0 "$PID" 2>/dev/null; then echo "Worker local parou"; exit 1; fi
  sleep 2
done
curl -fsS --max-time 5 http://127.0.0.1:8787/api/__sandbox_health
node tests/erp-cloudflare/ui/browser-test.mjs
