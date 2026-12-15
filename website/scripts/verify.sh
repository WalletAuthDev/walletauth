#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
bash website/scripts/install-hugo.sh "$scratch/bin"
export PATH="$scratch/bin:$PATH"
npm ci --prefix website --ignore-scripts --no-audit --no-fund
chrome=${WALLETAUTH_WEBSITE_CHROMIUM:-$(node -e 'process.stdout.write(require("playwright").chromium.executablePath())')}
test -x "$chrome"
"$chrome" --version
node --test website/tests/resolve-release.test.mjs
python3 website/tests/verify_site.py "$chrome"
