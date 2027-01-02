# Verification evidence — US-010-01

Status: BLOCKED

## Context and provenance

Linux, Node 24.22.3, npm 11.19.1. Branch feat/us-010-01-install-verify from c838ebe. CLI and Skill tested at eb7d3b5, final site at c26da05. The operator approved the attached draft for implementation. Prior human merge #46 recovered locally in 54a42cc and cf18694. No hosted CI or publication requested for this story.

## Acceptance matrix

| AC | Observations |
| --- | --- |
| 01 | Reviewed the standard prompt and host-specific variants. Clean Codex fixture exercised setup directly. No end-to-end language model transcripts for all three hosts. |
| 02 | Six runtime/scope combinations passed with matching bytes, setup JSON and repeat runs. Absolute OpenClaw override passed and relative failed before writes. |
| 03 | Reviewed seven decision questions and cancellation instructions. Live ambiguity, decline and upgrade dialogues remain untested. |
| 04 | Candidate provenance, wrong digest, tampered bundle, mismatched Skill version and unavailable/withdrawn site fixtures tested. Trust evaluation of a PATH candidate belongs to the host. |
| 05 | Missing flock options stopped before setup. OS, prefix and partial npm failure recovery reviewed in instructions, not exercised on all platforms. |
| 06 | Codex fixture reused CLI and second setup reported skill_changed false. Distribution tests repeat each installation. |
| 07 | Modified managed file, unowned destination, marker symlink, lock and backup preserved. Host approval of a managed upgrade and shadowing need live verification. |
| 08 | Online loopback monitor saw zero requests. After closing it the local check succeeded again. Both preserved a synthetic private identity file and created only the expected runtime lock there. |
| 09 | Read-only path invoked only --version and read the three files, with equal before/after file inventories and hashes and no runtime lock. |
| 10 | Real Codex app server detected the installed copy, rejected a disabled entry and rediscovered it after refresh. Missing runtime PATH reproduced. Claude Code and OpenClaw are unavailable. |
| 11 | Reviewed reporting instructions and inspected fixture JSON for paths, versions, compatibility and change flags. Live agent reports remain unverified across hosts. |
| 12 | Five-page fixtures compare HTML and Markdown, check both LLM indexes and separate installation from the first authorized read. |

## Verification

- Initial bash scripts/verify.sh stopped on missing TypeScript. Restored dependencies with npm ci --no-audit --no-fund.
- node distribution/cli/scripts/verify.mjs exited 0 with 11 package/release tests and 15 installed CLI integration tests. Used a local development artifact, never a public version recommendation.
- node --test website/tests/resolve-release.test.mjs exited 0 with 3 tests.
- Codex 0.172.0-alpha.2 fixture used a temporary git project, isolated HOME, CODEX_HOME and XDG_STATE_HOME, and a temporary user prefix on PATH. Build with node distribution/cli/scripts/pack.mjs and install the resulting local archive with npm install --offline --global --ignore-scripts --prefix PREFIX. Run walletauth --version and walletauth setup skills --agent codex --scope project twice. Both returned version 0.1.4, project scope, runtime codex, destination PROJECT/.agents/skills/walletauth and cli_changed false. Only the first reported skill_changed true.
- Set WALLETAUTH_CODEX_WORKSPACE, WALLETAUTH_CODEX_HOME and WALLETAUTH_CODEX_EXECUTABLE to that project, temporary Codex home and prefix/bin/walletauth. Run python3 distribution/cli/tests/codex-workflow.py doctor --skill-version 0.1.4. Forced skills/list found exactly one enabled copy and command/exec returned success. Setting enabled = false for the absolute SKILL.md path in the temporary profile's skills.config made the discovery assertion fail as expected. Restoring the profile and repeating discovery succeeded without setup. Through command/exec, command -v walletauth resolved the temporary executable and --version printed 0.1.4. Restricting PATH to /usr/bin:/bin hid it. The Skill checksum was unchanged throughout.

- node --test distribution/cli/tests/sync-source.test.mjs distribution/cli/tests/standalone-candidate.test.mjs distribution/cli/tests/reconcile-release.test.mjs exited 0 with 22 tests.
- With the pinned Hugo 0.172.3 and Hextra archive, npm ci --prefix website --ignore-scripts --no-audit --no-fund followed by python3 website/tests/verify_site.py /usr/bin/chromium passed all 5 tests. The initial audit during application tests scored 78 on API performance. Repeating with unchanged thresholds gave SEO 100 for every route and performance 98, 96, 96, 95 and 93 for Home, Get Started, Skills, CLI and API respectively.
- bash scripts/verify.sh after dependency installation exited 1. Passed 48 harness and 41 structure tests, lint and type checks. 383/384 application tests passed. The database refusal case at tests/app/database.test.ts:123 exceeded 5000ms. npm test -- tests/app/database.test.ts -t 'refuses missing confirmation' passed in isolation. npm run build exited 0.
- python3 scripts/check_scope.py --base origin/main --head HEAD --scope work/US-010-01/scope.json and git diff --check origin/main passed. The declared path list exactly matches the changed paths.

- Sequential bash scripts/verify.sh at c26da05 exited 1. The Playwright CDN denied the download (403), so temporary PLAYWRIGHT_BROWSERS_PATH links selected system Chromium 156.0.8078.79. Used a temporary NODE_COMPILE_CACHE. All 384 application tests passed, along with the build. Playwright passed 90 of 91. The MetaMask extension-absent case timed out after 30 seconds. Reproduced with npm run test:e2e -- tests/e2e/wallet-shortcuts.spec.ts -g 'MetaMask icon uses'. The trace ends during the cancel click after the session check. No sign-in code or timeouts changed. Package and website checks above ran independently.

## Review

Checked the installer, wrapper, diagnostic, delegating repository adapter and site builder against the story and product boundaries. Reviewed the [Codex](https://learn.chatgpt.com/docs/build-skills), [OpenClaw](https://docs.openclaw.ai/tools/skills), [OpenClaw CLI](https://docs.openclaw.ai/cli/skills) and [Claude Code](https://code.claude.com/docs/en/skills) guides. Host context, provenance and permission decisions remain instructions for the installing agent. No issuer or credential command is required. Fixed marker symlink handling, moved the Home introduction below the availability notice after the 320px fit assertion failed, and used hugo.Data for the pinned builder. All 21 changed paths are declared.

## Known limitations

AC-01 and AC-10 require real host verification. The environment lacks Claude Code and OpenClaw, and installing hosts is outside scope. A separate approved coordinated version bump and release are required before the changed package can be published. Existing published 0.1.4 bytes are immutable.

## Human acceptance

Pending local verification, finished-result review, PR checks and human merge.
