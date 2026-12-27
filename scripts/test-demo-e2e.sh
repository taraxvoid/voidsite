#!/bin/sh
# The live demo's e2e (demo/README.md), on a fresh local D1 so the run covers
# loading the demo content.
set -e
rm -rf .wrangler/state
trap 'rm -rf .wrangler/state' EXIT
aube run build:demo
DEMO_E2E=1 aube exec playwright test test/e2e/demo.spec.ts test/e2e/site.spec.ts test/e2e/a11y.spec.ts "$@"
