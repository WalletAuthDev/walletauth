# Verification evidence — US-006-03

Status: PASS

## Context and provenance

- READY approval on 2026-12-08 in Asia/Shanghai at `508238e74d8bbd50ca1ef94e8783935ae714fca1`. Integration base `4889c28ce0c9eed72c4441c9d0cf7ae1942c1106`.
- Predecessor acceptance verified from GitHub PR #22 and required checks on head `b4fdc627e6b3cee231c4a42137fc0590e5a78877`. Local recovery record `282149ec660d75f850b829a1458e1f79e93601b4`.
- `WalletAuthDev` approved moving live mechanism verification after engineering merge on 2026-12-08 in Asia/Shanghai. Amendment commit `ebf9823890d3dd6a1ecad8d91ef9f291e4e37f8e`. Tested revision with the verification fixture correction `05ec7367dd04d2584f7fafe763cee93bce3a709d`. Local verification and workflow review remain required for QA. Live checks must pass before public release.
- Local Linux, Node.js 22.23.3 and npm 10.9.9. The human approved the finished result for the implementation PR and its required CI.

## Acceptance matrix

| AC | Result |
|---|---|
| 01 | Verified the maintainer-created public GitHub repository and reviewed the documented canonical/downstream ownership and templates. Installing the reviewed downstream files remains in the post-merge external setup. |
| 02–03 | Pass locally. Packed one precompiled scoped package with the approved executable and exact inventory. The integrated verifier installed it in an isolated offline user prefix with lifecycle scripts disabled. |
| 04 | Pass locally. Downstream installation guide and machine-readable manifest identify the package, executable, all four consumption methods, version and compatibility. |
| 05–07 | Pending coordinated authorized public release. The local offline install and an npm 11.21.1 loopback URL install passed. Neither is a public-channel result. |
| 08 | Pass locally. The release manifest, package, executable and bundled skill were bound to version 0.1.0 and tag identifier v0.1.0. No Git tag was created. |
| 09 | Local upgrade, uninstall, reinstall and rollback passed against the amended candidate and a compatible 0.1.1 fixture with the same protected runtime. Issuer access, identity, app ownership and cross-wallet denial passed. Public channel switching remains part of post-publication verification. |
| 10 | Pass under local regressions. Existing unsafe-state, incompatible version, alternate issuer and recovery denials passed with the candidate CLI. |
| 11 | Verified the source, tarball digest, pinned dependencies, manifest and workflow locally. Native GitHub attestation is required after merge and before public release. |
| 12 | Pass locally. SPDX component inventory matched the bundle, packaging included license and notice files, and credential scan and public npm advisory audit reported no findings. |
| 13 | Pending authorized public release. Actual npm and GitHub byte/provenance comparison has not run. |
| 14 | Pass in local negative fixtures. Inventory, digest, repository, workflow, revision, version and run substitutions failed. A failing synthetic attestation command prevented release mutation commands. Hosted enforcement is pending. |
| 15 | Post-merge and before public release. npm namespace confirmation, bootstrap and stage-only Trusted Publisher configuration pending. The earlier package lookup returned HTTP 404. |
| 16 | Both manual workflows passed static review and lint. Local preparation and npm staging dry run passed. Live cross-repository retrieval and OIDC staging are post-merge release gates. |
| 17 | Post-merge and before public release. Local tests verified workflow permission declarations and refusal when the attestation command fails. Hosted enforcement evidence is still required. |
| 18 | Local fixtures passed partial upload, incomplete-publication denial, missing-file recovery, repeat-publication safety and digest substitution rejection. Live controlled recovery is required after merge and before release. |
| 19 | Pass locally. Existing installed and repository CLI tests covered persistent identity, SIWE, token and IAT, owned client operations, cross-wallet denial and protected recovery. Human-delegated and machine checks remained in the full application suite. |
| 20 | Full scoped local verification, local mechanism tests and workflow review passed. The human approved the implementation PR and its required CI. Required live release tests follow engineering merge. |

## Verification

- Baseline `bash scripts/verify.sh` on US-006-03 READY commit `508238e` exited 0. Passed harness, structure, dependency, lint, typecheck, build, 379 application, 91 browser, 3 package and 14 installed CLI regressions. Log `/tmp/walletauth-us00603-baseline.log`.
- Authenticated GitHub repository lookup verified `WalletAuthDev/cli`, ID `1487947545`, public with default branch `main`. The maintainer created it during delivery. The repository was empty at verification. Anonymous npm registry lookup for the scoped package returned 404. Namespace ownership and initial configuration are unverified.
- On implementation `d979c28815695583d98a4e539f04db30797a3cd7`, `release-candidate.mjs prepare` and `verify` succeeded with source equal to the commit, version `0.1.0`, and local fixture run ID `1`. Candidate `/tmp/walletauth-us00603-candidate.Gdh3iD/candidate`; tarball SHA-256 `bb68ee3355d275cc6108d5ae40c40235797becb94be76f1f701e332f49a0cfb1`. The audit evaluated four bundled dependencies and returned zero findings. The attestation step runs on GitHub and was not exercised.
- `actionlint 1.7.12 .github/workflows/release-cli.yml distribution/cli/downstream/publish.yml` exited 0. Independent YAML parsing and `bash -n` of all shell steps exited 0.
- npm 11.21.1 installed the audited tarball from a loopback URL with `--allow-remote=root --allow-git=none --ignore-scripts` and `walletauth --version` returned `0.1.0`. An anonymous `npm stage publish <tarball> --access=public --tag=latest --ignore-scripts --dry-run` exited 0 and identified the correct tarball. No stage or release was created.
- `AGENT_AUTH_TEST_EXECUTABLE=<compatibility-fixture> npm test -- tests/app/agent-distribution.test.ts -t 'runs the bundled commands'` exited 0 with one selected test. The fixture reinstalled versions 0.1.0 and 0.1.1 four times with the same runtime state through creation, reads, peer denial and restart. Fixture runner and transition log are in the directory referenced by `/tmp/walletauth-us00603-compat-path`.
- A disposable executable simulating `gh` exercised the real downstream helper without network instructions. The first upload preserved a partial draft and failed, publication rejected incomplete assets, retry uploaded the remaining files, and a repeated publish issued just one edit. The substituted digest failed closed. Command trace directory is recorded in `/tmp/walletauth-us00603-recovery-path`.

- Full scoped `bash scripts/verify.sh` exited 0 on `d979c28815695583d98a4e539f04db30797a3cd7`. Passed 43 harness tests, 41 structure tests, 379 application tests, 91 Playwright tests, 8 packaging and release tests, and 14 installed CLI tests. The scope, dependency, lint, typecheck and build checks passed. Log `/tmp/walletauth-us00603-final.log`. The same digest was generated by the full verifier and the manual candidate build.
- Running `node distribution/cli/scripts/verify.mjs <reviewed-local-tarball>` separately exited 0 on the exact audited tarball, with 8 package/release tests and 14 installed CLI tests. Log `/tmp/walletauth-us00603-supplied-artifact.log`.

- The first full amended run on `ebf9823` exited 1 with 90 browser passes and one failure. The test completed OAuth device sign-in and reached the exact QR URL assertion, but the terminal decoder returned no value. Reproduced the same failure using a Node warning before the rendered QR and found additional valid matrices the decoder missed in one orientation. Fixed the test fixture to decode UTF-8 across chunks, isolate QR rows and try multiple raster scales and rotations on a decode miss. The product output and exact URL assertion stayed intact. The first focused check decoded 121 matrices with and without warnings and rejected diagnostic-only stderr. A broader sample caught valid inputs requiring another raster size, so the interim full run was stopped while the decoder fixture was adjusted. The final fixture decoded all 6,000 sampled payloads and passed the focused real browser test. Logs `/tmp/walletauth-us00603-amended.log`, `/tmp/walletauth-us00603-terminal-qr-robust.log`, and `/tmp/walletauth-us00603-terminal-qr-browser.log`.
- After the fixture correction, full scoped `bash scripts/verify.sh` exited 0 at `05ec7367dd04d2584f7fafe763cee93bce3a709d`. Passed 43 harness, 41 structure, 379 application, 91 browser, 8 package/release and 14 installed CLI tests. Scope, dependency, lint, typecheck and build checks also passed. Log `/tmp/walletauth-us00603-qa-final.log`.
- Rebuilt the amended local candidate with `release-candidate.mjs prepare` and independently ran `verify`. Both exited 0. Artifact `/tmp/walletauth-us00603-qa-candidate.mvg3ZL/candidate/walletauthdev-walletauth-0.1.0.tgz`, SHA-256 `9ed84f13a9c497ba924ff5b154c3518f1b21ce5edefefb8ce11c656f795eb8bd`, bundled dependency audit zero findings. No hosted attestation was created.
- `AGENT_AUTH_TEST_EXECUTABLE=<amended-fixture> npm test -- tests/app/agent-distribution.test.ts -t 'runs the bundled commands'` passed its one selected test. The fixture upgrades to 0.1.1 and uninstalls it before reinstalling 0.1.0. The original wallet identity and app access persisted through the transitions. Log `/tmp/walletauth-us00603-qa-compat.log`, runner and transition log in the directory referenced by `/tmp/walletauth-us00603-qa-compat-path`.

## Review

Reviewed the complete branch diff against the approved scope and actual package inventory. Confirmed read-only build and test permissions, separate attestation, npm stage-only command, protected downstream publication job, immutable candidate selection, fail-closed artifact and digest checks, and unchanged server, frontend, deterministic CLI, Vision, Contract and existing PR CI workflow. Recovered the previously observed US-006-02 acceptance with no changes to its historical approvals or checks. Live environment enforcement, initial npm setup, and control of the requested scope remain unverified.

## Known limitations and remaining release gates

- The previous blocker was the GitHub default-branch requirement for manual dispatch. The explicit amendment resolved the ordering conflict. Native attestation verification and the controlled live checks under AC-11 and AC-15–AC-18 remain required after engineering merge and before public release. [GitHub workflow dispatch requirements](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onworkflow_dispatch).
- The newly created downstream repository is available, but the reviewed workflow files, protected environments, a narrowly scoped Actions read credential, and npm scope/bootstrap authorization are still needed for live testing. npm's initial staging may expose a placeholder and requires separate authorization. [npm staged publishing](https://docs.npmjs.com/staged-publishing/).
- Coordinated public release approval and actual public installation tests remain separate from engineering acceptance. Required story CI runs on the implementation PR. npm staging and public release remain separate.

## Human acceptance

The human explicitly approved the finished result in this conversation at `97f582b0a8945ed415b1978f421a80e16b376560`, authorizing the implementation PR and required CI. Required checks and human merge establish engineering acceptance. Live publication-mechanism verification follows engineering merge.

- GitHub confirms that `WalletAuthDev` merged [PR #24](https://github.com/WalletAuthDev/walletauth/pull/24) on 2026-12-08 at 07:03:41 UTC. The merge commit is `510c68765088a7997cd52a194bc0f48635005ed9`.
- The PR head `f080d52b61c689b9303c3f96b84b48614bf0bdc0` passed both required checks before merge. [Harness and product verification](https://github.com/WalletAuthDev/walletauth/actions/runs/48006665782/job/147274451428) · [PR path scope](https://github.com/WalletAuthDev/walletauth/actions/runs/48006665782/job/147274451076)
