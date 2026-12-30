#!/usr/bin/env bash
set -euo pipefail
if [[ "${1:-}" != "--api-only" ]]; then
  test "${GCLOUD_PROJECT}" = demo-ra-erp-cloudflare
  test "${FIRESTORE_EMULATOR_HOST}" = 127.0.0.1:8080
  test "${FIREBASE_AUTH_EMULATOR_HOST}" = 127.0.0.1:9099
fi
test "${GITHUB_REF_NAME}" = test/ra-erp-cloudflare-isolado
# Only localhost, build/test fixtures, no remote Cloudflare credentials.
unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY GOOGLE_APPLICATION_CREDENTIALS FIREBASE_SERVICE_ACCOUNT_KEY GEMINI_API_KEY SUPABASE_SECRET_KEY SUPABASE_SERVICE_ROLE_KEY CRON_SECRET
export CI=true WRANGLER_SEND_METRICS=false
# Node-target bundling preserves iconv-lite's Node stream implementation
# instead of selecting its browser shim through Wrangler's default bundler.
node tests/erp-cloudflare/ui/bundle.mjs
setsid "${RA_TOOL_DIR}/node_modules/.bin/wrangler" dev --local --ip 127.0.0.1 --port 8787 --config tests/erp-cloudflare/ui/wrangler.json > /tmp/ra-sandbox-worker.log 2>&1 &
PID=$!
trap 'kill -- -"$PID" 2>/dev/null || kill "$PID" 2>/dev/null || true; grep -A 12 -B 2 -E "RA_LOCAL_API_RUNTIME|ERROR|500 Internal" /tmp/ra-sandbox-worker.log || true; tail -35 /tmp/ra-sandbox-worker.log' EXIT
if [[ "${1:-}" = "--api-only" ]]; then
  for i in $(seq 1 15); do
    if curl -fsS --max-time 5 http://127.0.0.1:8787/login >/dev/null; then break; fi
    if ! kill -0 "$PID" 2>/dev/null; then break; fi
    sleep 2
  done
  node tests/erp-cloudflare/ui/api-test.mjs
  exit
fi
# Check assets separately so an API failure cannot prevent browser/PDF validation.
for i in $(seq 1 12); do
  if curl -fsS --max-time 5 http://127.0.0.1:8787/login >/dev/null; then break; fi
  if ! kill -0 "$PID" 2>/dev/null; then break; fi
  sleep 2
done
if ! curl -fsS --max-time 5 http://127.0.0.1:8787/login >/dev/null; then
  echo "WORKER ASSETS indisponível: UI testada pelo servidor estático local, não Workerd"
  kill -- -"$PID" 2>/dev/null || kill "$PID" 2>/dev/null || true
  sleep 2
  setsid npx --no-install vite preview --host 127.0.0.1 --port 8787 --strictPort > /tmp/ra-sandbox-vite.log 2>&1 &
  PID=$!
  for i in $(seq 1 10); do curl -fsS http://127.0.0.1:8787/login >/dev/null && break; sleep 1; done
fi
# API health is asserted inside browser-test, separately from browser/PDF checks.
node tests/erp-cloudflare/ui/browser-test.mjs
