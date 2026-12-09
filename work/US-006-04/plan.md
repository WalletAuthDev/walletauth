# Delivery plan — US-006-04

## Story and scope

The maintainer approved the revised criteria on 2026-12-08. The delivery branch is `codex/us-006-04`, based on main at `510c68765088a7997cd52a194bc0f48635005ed9`. Include the verified US-006-03 acceptance record from `5906171`. Preserve the existing application behavior, protected release approvals, and published scoped package history.

## Implementation order

1. Build and test the manifest-driven source copy and conflict detection locally before wiring any privileged workflow.
2. Prepare and verify the independent checkout, CI and version-triggered candidate preparation in the CLI repository.
3. Bind the validated candidate to stage-only publishing, then reconcile npm, GitHub and Skill availability with the approved publication order.
4. Verify recovery, isolated future ownership mode and installation paths. Keep authenticated hosted checks and release approvals distinct from local tests.

## Structure and paths

Use `distribution/cli/` for tooling and fixtures, following the ownership in `docs/PROJECT_STRUCTURE.md`. The first implementation change adds a manifest at `distribution/cli/sync-manifest.json`, synchronization script under `distribution/cli/scripts/`, and tests under `distribution/cli/tests/`. The sync script owns explicitly managed source paths and a digest record in the downstream checkout. Downstream workflows, governance, and independent release metadata stay downstream-owned. Extend the scope manifest and this plan before adding workflow or packaging paths needed by later steps.

The server, frontend, deterministic CLI, installed Skill, local adapter and website behavior do not change in this implementation step. Synchronization moves source and packaging inputs to the approved downstream repository.

## Baseline and acceptance checks

The existing baseline passed harness, dependency structure, lint, type check, build, CLI and 91 browser tests with cloud Chromium. The app suite passed 378 of 379. The one-millisecond agent session-duration failure passed on isolated rerun. Record this as a baseline finding until a complete later run is available.

| Criteria | Verification |
|---|---|
| AC-0105 through AC-0112 | Local Git fixtures for allowlisted source, protected downstream files, authorized deletion, upstream SHA, digests, no-op retries and concurrent or conflicting downstream edits |
| AC-0101 through AC-0104, AC-0113 through AC-0115 | Workflow trigger and permission review, then controlled GitHub sync and PR verification |
| AC-0201 through AC-0413 | Independent checkout, frozen install, build, packaged CLI and isolated compatibility workflows |
| AC-0501 through AC-0711 | Coordinated version checks, immutable source and candidate bytes, Skill digest and SBOM tests |
| AC-0801 through AC-0813 | Bootstrap record, authorized stage-only workflow and receipt verification |
| AC-0901 through AC-1118 | Hosted protection and provenance checks, local state and failure tests, controlled reconciliation |
| AC-1201 through AC-1211 | Independent source fixture and transfer procedure review |
| AC-1301 through AC-1313 | Separately authorized public verification and durable evidence |

## Hosted dependencies

The maintainer confirmed the private App installation on `WalletAuthDev/cli` and `WalletAuthDev/skills`. The private key stays with the maintainer until the reviewed workflow specifies the secret destination. The Skill catalog has no initial commit yet. Installing host workflows or initializing that repository must follow repository-owner approval and branch protection. The first npm stage is for bootstrap ownership and has no hosted attestation.

## Synchronization workflow paths

- Add `.github/workflows/sync-cli.yml` for the protected upstream branch. Its app token is issued only for the CLI repository. It pushes a dedicated sync branch and opens a PR. It requests auto-merge only when the required standalone check is visible in GitHub protection.
- Add the local synchronization tests to `scripts/project-verify.sh` so the existing project gate exercises them.

## Independent checkout and CI paths

- Add the independent development package, frozen lockfile and CLI-only TypeScript config under `distribution/cli/standalone/` for mirroring to the downstream root. Extend the existing packager and installed checks to handle both the historical scoped build and the unscoped downstream build.
- Add the downstream-owned `ci.yml` template under `distribution/cli/downstream/`. The synchronization manifest excludes all workflow paths. A reviewed installation of the template belongs to a separate downstream change.
- Extend the workflow inventory fixture in `tests/test_ci.py` to recognize only the new approved synchronization trigger and enforce its main-branch and app-token limits. Preserve the unrelated full-verification trigger and checks.

## Downstream candidate and npm staging paths

- Extract the existing audit/SBOM logic into a shared packaging module. The standalone candidate captures one downstream commit, the synchronized source, the canonical Skill contents and the reviewed package digests.
- Add a downstream `publish-coordinated.yml` template with version-bump preparation, candidate checks, a separate attestation job and a protected stage-only job. Its name is distinct from the historical downstream artifact publication workflow. Staging pins the exact run and tarball and records the result separately.
- Document the reviewed workflow inputs and GitHub environment setup in `docs/DEVELOPMENT.md`. No private keys belong in repository files.

## Coordinated publication and recovery paths

- Put candidate reconciliation and catalog snapshot checks in `distribution/cli/scripts/`. They verify exact bytes, independently verified npm provenance, the selected GitHub workflow and protected publish sequencing. Recovery never invokes npm staging or rebuilds a selected candidate.
- Add the reviewed `reconcile-release.yml` downstream template. Keep the GitHub contents-write job behind the existing `release` environment. Catalog credentials are restricted to `WalletAuthDev/skills`, and a verified catalog snapshot uses a PR.
- Extend the downstream publish template to preserve an immutable draft before npm staging. Add local fixtures covering partial publication, provenance mismatch, superseded versions, conflicting Skill paths and idempotent reconciliation.
- Prepare a separate 0.1.1 version change only once the release procedure is locally reviewable. The published 0.1.0 is historical and cannot be staged again.
- Add the catalog-owned `skill-ci.yml` template to check a proposed snapshot against the exact attested CLI release. It must be installed through catalog bootstrap review before any auto-merge.
