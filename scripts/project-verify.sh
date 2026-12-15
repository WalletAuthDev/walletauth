#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
node scripts/check-lockfile.mjs
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
node --test distribution/cli/tests/sync-source.test.mjs distribution/cli/tests/standalone-candidate.test.mjs distribution/cli/tests/reconcile-release.test.mjs
node distribution/cli/scripts/verify.mjs
bash website/scripts/verify.sh
