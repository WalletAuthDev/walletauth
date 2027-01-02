# Delivery plan — US-010-01

The operator approved the attached story and AC-01 through AC-12 with “accept and implement us-010-01”. Base c838ebe, branch feat/us-010-01-install-verify. Initial bash scripts/verify.sh failed on missing TypeScript. Restore locked dependencies.

## Scope and ownership

Follow docs/PROJECT_STRUCTURE.md and the exact files in scope.json. Recover PR #46 in the previous story and evidence. Add this story, map entry and execution records. Use the existing shared installer source for host decisions on Get Started and Skills, preserve navigation and accessible text, and update Home, CLI and API. Check release rendering in site.py and verify_site.py. Update canonical Skill and workflow for local verification. The repository adapter delegates unchanged. Harden release wrapper prerequisites and installer preservation, test through standalone distribution.test.mjs. No new area, runtime API, server, frontend, identity, publication or dependency changes.

## Verification

- AC-01, AC-03, AC-10, AC-11 — inspect host prompts, permission decisions and redacted outcomes. Real selection needs each supported runtime.
- AC-02, AC-04 through AC-09 — distribution integration tests for exact targets, integrity, conflicts, repeat setup, monitored local checks and read-only snapshots. Review host-only preconditions separately.
- AC-12 — website fixtures, five pages, machine indexes, browser accessibility and responsive checks.
- Run bash scripts/verify.sh and review full diff and scope before QA. Wait for finished-result review before PR/CI and human merge before acceptance.

Technical revision — include website/layouts/home.llms.txt so the short discovery index also separates installation from the authorized read and respects unavailable recommendations.
