# Delivery plan — US-006-02

## Story and scope

- Story: `backlog/US-006-02.md`, approved AC-01–AC-16 and its six narrow US-006-01 refinements.
- READY decision: “approval us-006-02” in this conversation on 2026-12-07 (Asia/Shanghai), responding to the request to approve the draft at `552acf68c6b6dc523a5cbcff28e2e65c52474d17`. Prior authenticated approval records link GitHub account ID `287687015` to the human reviewer. GitHub now resolves that same ID to `WalletAuthDev`.
- Delivery branch: `codex/us-006-02-unified-development`, based on the PR #21 draft, a direct descendant of integration base `6ae5bc45bda3285b53b2e29f79486054f0810198`. Carry forward the confirmed US-006-01 acceptance metadata and provenance via the PROCESS requirement.
- Public publishing, hosted release workflows, distribution repositories, production, protocol changes and protected-state migration are excluded. Cutover requires human acceptance.

## Current architecture and approach

| Component | Impact |
|---|---|
| Server and frontend | Existing owners and behavior. Run application and browser regressions. |
| Deterministic CLI | Retain `cli/` and the internal npm entry. Reuse the installed entry, with an updated public help hint only. |
| Agent Skill and local adapter | Import the published skill workflow, name it `walletauth`, and move repository-specific instructions to a thin adapter that maps the installed commands to the existing local npm entry. |
| Standalone packaging | Adapt the reviewed local package wrapper, setup support, metadata, and verification from the pinned legacy tree. Reuse the local bundle builder. Stage generated outputs in temporary directories. |
| Documentation and checks | Update structure, development, contributor and story guidance. Extend existing full verification and run existing installed-CLI integration cases against the packaged executable. |
| Website | Future component. |

## Structure and writable paths

- See `scope.json` for exact approved-story delivery paths. Existing verification artifacts for US-006-01 receive only the delayed acceptance record, with all earlier evidence retained.
- `cli/` continues to own deterministic CLI behavior. `distribution/cli/{src,scripts,tests}/` owns package integration, setup and local verification. Package sources consume the CLI through `cli/agent-distribution.ts`, and the build rejects code outside `cli/` and lockfile-tracked dependencies. The package consumes the canonical skill as data. It does not serve the backend or frontend.
- `skills/walletauth/{SKILL.md,LICENSE,references/workflow.md}` owns the standalone instructions. `.agents/skills/walletauth/SKILL.md` references those instructions and explains the repository entry point. No future directories are created.
- Native project skill discovery and the selected installed lifecycle test use `distribution/cli/tests/codex-workflow.py` locally. The ordinary harness verifies the installed binary without requiring a Codex installation in CI.
- Path revision after the first structure run: add `config/project-structure.json` to declare the `distribution` and `skills` repository areas. The production scanner retains its existing domain and runtime boundary checks. The package builder separately checks the compile-time source boundary and the installed inventory.
- Baseline results and migration file inventory appear in `evidence.md`. Path revisions are recorded here before editing affected files.

## Acceptance tests

| AC | Verification |
|---|---|
| 01 | Bundle and install offline from the canonical checkout and run from a separate temporary directory. |
| 02 | Compare source/main/tag and open legacy PRs, review import/exclusion inventory and notices, and recheck remote head before presenting QA. |
| 03 | Existing application build, lint, typecheck and dependency checks, plus package-boundary verification. |
| 04 | Canonical metadata/directory and native Codex skill discovery. |
| 05 | Check adapter reference integrity and invoke the repository-local npm entry in the test flow. |
| 06 | Compare command references to actual help/operations. Run tests through the precompiled bundle. |
| 07 | Verify source revision, tree, locked dependencies, file digests and npm tarball digest. |
| 08 | Offline npm install with ignored scripts in an isolated prefix. Run version, help and doctor. |
| 09 | Assert exact pack inventory, notices, no runtime dependencies, and no state writes during install. Test output redaction in the installed regressions. |
| 10 | `bash scripts/verify.sh` with product, browser, scope and installed CLI checks. |
| 11 | Installed CLI regression restores an identity created via the local npm CLI and rejects broken established state. |
| 12 | Native Codex project discovers the packaged skill and exercises installed CLI operations with test issuer, denial and restart checks. |
| 13 | Review contributor guidance, plan and scoped diff. |
| 14 | Check the project verification entry point runs packaging, setup and installed-regression checks. Record actual outcomes and deferred public distribution checks. |
| 15 | Review ownership cutover/rollback directions and recheck pinned source. |
| 16 | Review the full diff against `main` and check historical product documents and approvals. |

## Verification commands

- Focused `node --test distribution/cli/tests/*.test.mjs` and structure checks.
- Full `bash scripts/verify.sh` with `STRUCTURE_SCOPE_BASE`, `STRUCTURE_SCOPE_HEAD` and `STRUCTURE_SCOPE_FILE` set.
- Independent second review of the complete diff and the actual packed file inventory before recording QA.

## Execution checklist

- [x] Baseline and migration source review recorded.
- [x] Approved scope implemented and verified locally.
- [ ] Complete diff and results presented for human review.
- [ ] Human finished-result approval before PR/CI.
- [ ] Required CI on reviewed PR before human merge.
- [ ] Confirmed human merge recorded locally for carry-forward.
