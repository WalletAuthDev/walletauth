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
verification_log="$scratch/verification.log"
status=0
(
  set -euo pipefail
  node --test website/tests/resolve-release.test.mjs
  python3 website/tests/verify_site.py "$chrome"
) > "$verification_log" 2>&1 &
wait "$!" || status=$?
PYTHONPATH=website/scripts python3 - "$verification_log" work/US-006-07/evidence.md work/US-009/evidence.md <<'PYCODE'
import sys
from pathlib import Path
from snapshot import SENSITIVE, require
for arg in sys.argv[1:]:
    path = Path(arg)
    require(not SENSITIVE.search(path.read_bytes()), f"Possible credential material in {path.name}")
PYCODE
cat "$verification_log"
exit "$status"
