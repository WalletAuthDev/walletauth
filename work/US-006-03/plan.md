# Delivery plan — US-006-03

## Story and scope

- Approved story: `backlog/US-006-03.md`, AC-01–AC-20. READY record `508238e74d8bbd50ca1ef94e8783935ae714fca1` on 2026-12-08 in Asia/Shanghai. Integration base `4889c28ce0c9eed72c4441c9d0cf7ae1942c1106`.
- Carry forward verified US-006-02 acceptance from `282149ec660d75f850b829a1458e1f79e93601b4` after declaring both files.
- The human approved the verification timing amendment on 2026-12-08 in Asia/Shanghai. Local mechanism tests and workflow review precede engineering acceptance. The live checks run after merge and must pass before public release. Public-consumption tests follow separately authorized coordinated publication.

## Current architecture and approach

| Component | Impact |
|---|---|
| Server and frontend | Existing owners, contracts and application/browser checks. |
| Deterministic CLI | Existing operations and storage. The packaging wrapper keeps explicit skill setup available. |
| Canonical Agent Skill and local adapter | Preserve version binding and existing local setup. Public skill publishing belongs to its follow-on. |
| Standalone packaging | Existing precompiled bundle and inventory. The standalone npm package becomes publishable, with public registry metadata. |
| Documentation, tests and verification | Candidate metadata, SPDX SBOM, bundled dependency audit, workflow security and release recovery checks, downstream installation guide and template. |
| Website | Future component. |

## Structure and writable paths

- `distribution/cli/scripts/` owns package candidate preparation and verification. Existing packaging still calls `cli/agent-distribution.ts` via the bundle, and the canonical skill is read as data.
- `.github/workflows/release-cli.yml` owns manually invoked preparation, attestation and separately gated npm staging. Existing PR CI checks keep their names, permissions and triggers. `tests/test_ci.py` admits only the specific manually triggered canonical release workflow and keeps the existing PR-trigger checks.
- `distribution/cli/downstream/{README.md,publish.yml,release.mjs}` owns the reviewed templates for the documentation, manually triggered workflow and helper in `WalletAuthDev/cli`. The downstream helper consumes signed artifacts. It does not implement authentication, rebuild the CLI or change wallet state.
- Child tests under `distribution/cli/tests/` exercise npm inventory, reviewed candidate bindings, stage/publish workflow boundaries and partial release recovery. The integrated verifier tests the exact candidate it builds or is given.
- Exact paths, including acceptance recovery and execution artifacts, are in `scope.json`.
- Verification path revision on 2026-12-08: harden the existing device terminal QR test fixture against stderr warnings and decoder orientation or rasterization failures. The real CLI output and exact decoded-URL assertion remain in the full browser suite.

## Acceptance verification

| AC | Verification |
|---|---|
| 01 | Confirm the host repository and documented canonical ownership. Inspect the installed downstream templates during post-merge hosted setup. |
| 02 | Pack one artifact and inspect name, CLI, allowlist, dependency and credential exclusions. |
| 03 | Install the exact tarball offline with scripts disabled using an isolated Linux user prefix and cold cache. |
| 04 | Review the downstream launch guide and parse version, runtime and provenance fields in release JSON. |
| 05–07 | After separate public release approval, use independent environments for npm install, npm exec, GitHub URL and offline installation. |
| 08 | Bind CLI, skill, package, tag, manifest and compatibility metadata to the reviewed version. |
| 09–10 | Run installed CLI identity and denial regressions; exercise reinstall and compatible package transitions with approved isolated artifacts. |
| 11 | Verify the local selection and manifest before QA. Verify native attestations for the exact source, workflow and candidate after merge, before public release. |
| 12 | Check SPDX bundle inventory, license, credential scan and public registry audit for bundled packages. |
| 13 | After authorized release, compare public tarballs and attestations through both channels against the reviewed digest. |
| 14 | Reject missing, tampered and substituted selection metadata, files and attestation failures before affected publication. |
| 15 | After merge and with external setup authorized, verify scope and access, complete bootstrap, and validate stage-only OIDC and human 2FA controls. |
| 16 | Review job permissions and pinned dependencies before QA. Validate cross-repository retrieval and stage-only OIDC after merge, before release. |
| 17 | Run controlled hosted authorization trials in approved test destinations after merge, before public release. Preserve actual logs. |
| 18 | Exercise missing uploads, retry and digest conflicts locally before QA and in authorized hosted trials after merge, before release. |
| 19 | Run the installed CLI lifecycle and existing human-delegated, agent and machine regressions. |
| 20 | Full scoped `bash scripts/verify.sh`, local mechanism tests and review before QA. Human PR and merge gates follow. Obtain required live checks before public release. |

## External dependencies

- The maintainer reported creation of `WalletAuthDev/cli`. The authenticated GitHub connector confirmed public repository ID `1487947545`, main as the default branch, and an empty repository.
- The public package lookup returned 404. This does not establish npm namespace ownership or supported initial package configuration. Host setup, staging placeholders, protected environment settings, any cross-repository credential, controlled hosted trials, and eventual public release retain their authorization requirements.
- The reviewed workflows bind trusted publisher setup to the canonical repository, `release-cli.yml`, and `npm-staging`. A separate downstream `release` environment is the human publication boundary. The local engineering suite does not exercise either hosted control.
