# Verification evidence — US-006-04

Status: PASS

## Context and provenance

- The maintainer authorized staging of the reviewed local bootstrap tarball, including npm's first-package placeholder. The hosted release workflow and final release approvals are separate.
- The maintainer supplied the authenticated output of `npm stage list walletauth-cli`. The stage receipt below records that observation.
- The cloud session verified the reviewed tarball against `checksums.sha256` and recomputed SHA-1. It matches the shasum in the maintainer's receipt. The local tarball was built from commit `0244a5df00550d50c4579976b98029d87e91dc41`.
- Public `npm owner ls walletauth-cli` verified `walletauthdev` as owner. Public `npm view walletauth-cli versions dist-tags --json` listed only `0.0.0-stage`, which also held the `latest` dist-tag.
- GitHub repository inspection verified `WalletAuthDev/walletauth`, `WalletAuthDev/cli`, and `WalletAuthDev/skills`. The existing downstream `publish.yml` handles GitHub release publication. npm staging for US-006-04 and its stage-only Trusted Publisher configuration are pending.
- The maintainer supplied GitHub App slug `walletauth-release-sync` and App ID `6132462`. The cloud GitHub connector received HTTP 404 from the App lookup. Its installation list exposed only the Codex connector. The maintainer confirmed that the private App is installed on only `WalletAuthDev/cli` and `WalletAuthDev/skills`. Installation-token permission checks in the hosted workflows remain pending.

## First npm stage receipt

```json
{
  "stageId": "32336cc8-9364-4573-9359-149cb32db698",
  "package": "walletauth-cli",
  "version": "0.1.0",
  "status": "staged",
  "tag": "latest",
  "access": "public",
  "stagedAt": "2026-12-08T15:01:13.257Z",
  "stagedBy": "walletauthdev",
  "sha1": "aa5f97a2ac0418d39d44021e1fec30ed76221415",
  "reviewedTarballSha256": "88846365ed5e74f4116a72af5e0400ce90596178ef6f508385748783a3cc9e8b",
  "receiptSource": "Maintainer-supplied authenticated npm stage list output"
}
```

## Acceptance matrix

| AC ID | Result |
|---|---|
| AC-0801 | The registry identifies the unscoped package and confirms maintainer ownership. |
| AC-0808 | Recorded the first stage and matched the receipt's shasum to the reviewed bytes locally. Automated staging evidence remains pending. |
| AC-0811 | The only public version observed was npm's placeholder. Version 0.1.0 remains staged in the maintainer's receipt. |
| AC-0813 | First-package ownership verified. Stage-only Trusted Publishing configuration and live verification remain pending. |

## Known limitations

- The cloud session has no authenticated npm session and relied on the maintainer's receipt for stage status.
- The bootstrap artifact has no hosted attestation. The stage does not establish release-candidate publication readiness or engineering acceptance.
- The session's GitHub integration did not expose the dedicated release GitHub App configuration. GitHub returned HTTP 403 when listing Actions variables and secrets. Confirm the app and its authorized installation scope before live cross-repository validation.

## Verification

- The manifest-based synchronization tests passed on Node.js 22.23.5. They cover allowlisted committed bytes, preservation of downstream files, unchanged retries, authorized deletion, stale inputs, unmanaged collisions, symlinks and credential-like material.
- A disposable clone of `WalletAuthDev/cli` at `fb12c8294426262a2c177fa9b36651adbcccd8a0` received the snapshot from `a0e7885`. The second synchronization found no changes. Its existing workflows, README and license had no diff. Independent `npm ci`, lint, type checking, build and the three installed packaging tests passed. Offline npm exec reported version 0.1.0.
- The synchronized source from `d1d919e` generated a local candidate in downstream fixture commit `d97eaaade5a4157e9bc7c6c6cf1404def528849f`. The tarball SHA-256 was `2c22577db53f42b11fa45397c31fedbab9d71399fd019f9ae2f06bb2a89fab31`. The local run selector was a fixture. Candidate and SBOM verification passed, a modified security report was rejected, and all 14 installed CLI compatibility tests passed against the exact tarball. This artifact is separate from the npm ownership bootstrap tarball.
- The 44 Python harness tests, eight synchronization/candidate tests and actionlint for the upstream synchronization and both downstream workflow templates passed. Existing dependency baselines and the complete declared scope check passed. The full product suite was not rerun after implementation in this checkpoint.

## Public npm bootstrap publication

- The maintainer reported approving the npm stage. The registry shows `walletauth-cli@0.1.0` published at `2026-12-09T12:35:31.987Z` and tagged `latest`. The earlier `0.0.0-stage` placeholder still exists.
- The downloaded npm tarball matched the reviewed local bootstrap file byte-for-byte. SHA-256 was `88846365ed5e74f4116a72af5e0400ce90596178ef6f508385748783a3cc9e8b`. A clean, version-pinned registry install with lifecycle scripts disabled matched the extracted tarball. `walletauth --version` returned `0.1.0` without creating wallet state.
- The npm registry metadata has a registry signature but no build provenance attestation for `0.1.0`. GitHub reported no CLI releases, and the Skill catalog advertised no Git refs. This is npm-only bootstrap publication. The coordinated release has not met its provenance, GitHub, or Skill criteria.
- The already published `walletauth-cli@0.1.0` cannot be replaced with the bytes of a hosted build. Prepare any coordinated release at a new version and retain this record of the partial publication.

## Remaining delivery work

The coordinated reconciliation and Skill promotion templates are implemented locally. Hosted workflow installation, protected environments, stage-only Trusted Publishing, initial Skill catalog setup, and live checks remain subject to the review and publication gates. The current downstream repository exposes the original GitHub publication workflow and the existing `release` environment. It does not yet expose the coordinated workflows or their staging environment. No remotely hosted run or registry mutation was requested during this local rehearsal.


## Coordinated 0.1.1 local rehearsal and review

- Reviewed implementation revision `1a3e6afccc8085586f722dda7d4c768f2df42399`. Full `bash scripts/verify.sh` exited 0 on clean revision `0a201f949b500dc5b1dc2185e4a3a109edc6053f` with the existing cloud configuration for system Chromium. It passed 44 harness checks, 41 structure fixtures, 379 application tests, 91 browser tests, 14 synchronization and reconciliation tests, eight existing packaging checks, and 14 installed CLI regressions. The clean-run log is `/tmp/walletauth-us00604-clean.gQdpVR`. The final change separates scheduled reconciliation from staging concurrency and rechecks protected main immediately before publication. Reran all 14 focused fixtures, actionlint on all five workflows, and the complete path-scope check on the final change.
- The earlier full run on `91b00dd` had one browser timeout in the late-injected wallet retry test. That test passed on the clean run. The intermediate run passed all browser tests but packaging refused to build from a checkout with an ongoing receipt-parser edit. The final clean run completed packaging.
- Two disposable repositories exercised a separate version-bump commit and a synchronized downstream build. The candidate is `walletauth-cli@0.1.1`, source `5f0a188ad42614221a006573a64a31409bc77ecb`, SHA-256 `33c94ddd0458a4671bbbe58c0e8b6eba8c3ef42aebff4e28d005204d5b950016`. Its local candidate manifest, audit, Skill snapshot, SBOM, checksums, and version-bump patch are under `data/walletauth-verified-release.K8oU4i/`. The run ID is a local fixture value. This candidate has no hosted attestation and was used only for rehearsal.
- Rebuilt that tarball byte-for-byte. Frozen install, lint, type checking, candidate checksums, four installed package checks and offline npm exec passed. Installed package tests exercised a fixture URL and verified the public discovery contract. Fourteen WalletGate compatibility tests passed against the first 0.1.1 rehearsal, and the final tarball passed the exact upgrade and rollback fixture against the published 0.1.0 bytes. The fixture created and listed an owned application on 0.1.1, read it on 0.1.0, and preserved the wallet identity across reinstalls. A separate independent checkout built and prepared the 0.1.1 candidate with no synchronization record.
- The pinned npm 11.21.1 staging dry run parsed the expected package and checksum and returned no stage ID. Tested the deployed jq receipt selector with npm's actual JSON shape and a synthetic stage ID. Public npm metadata returned 404 for 0.1.1. The live read-only provenance gate held 0.1.0 for missing build provenance.
- Simulated GitHub operations demonstrated recovery after a partial draft upload, no duplicate upload on repeat, rejection while npm was pending, and publication of the matching draft only once after a simulated verified npm observation. A second check of protected main prevented the simulated write when the version advanced during npm verification. Unit fixtures covered mismatched bytes, missing or mismatched provenance, replaced release assets, stale tags, catalog conflicts, and idempotent Skill snapshots. Simulated attestations are local evidence only.
- Public publication and the final cross-channel verification await the genuine hosted candidate. User review approval is required before creating the story PR or requesting CI. The release version bump remains a separate reviewed change after workflow and environment setup.

## Review

Reviewed the complete patch against the declared scope, the phase order in AC8
through AC11, and the hosted approval constraints. The stage job accepts only
the attested candidate, never approves npm publication, and records an
attempt before invoking npm. Reconciliation cannot restage a package.
Protected GitHub publication requires verified registry provenance and an
unchanged selected version. Catalog updates scope the App to the Skill
repository and preserve protected-branch and PR requirements. The local
candidate passed the packaging and installed checks, but the review does not
establish live GitHub, npm OIDC or public Skill readiness.

## Human acceptance

- GitHub records `WalletAuthDev` (account type `User`) merging the reviewed head `5309c547748c9692ba022679fe79ec6658caf461` to `main` at `2026-12-09T14:55:36Z`. The merge commit is `8155598a8df0b370b670c93608825b2783208cce`. [PR #27](https://github.com/WalletAuthDev/walletauth/pull/27)
- Both required checks passed on the reviewed head before the merge. PR path scope passed at `2026-12-09T14:50:23Z`. [PR path scope](https://github.com/WalletAuthDev/walletauth/actions/runs/48328728315/job/148390935503)
- Harness and product verification passed at `2026-12-09T14:55:22Z`. [Harness and product verification](https://github.com/WalletAuthDev/walletauth/actions/runs/48328728315/job/148390936004)
- The post-merge synchronization validated its diff, then stopped during GitHub App token creation with `[@octokit/auth-app] appId option is required`. The step to open the CLI synchronization PR was skipped. GitHub reported no protection rules for `cli-sync` at inspection time and returned HTTP 403 when reading the environment variable and secret metadata. Hosted synchronization is pending the documented environment setup. [Synchronization run](https://github.com/WalletAuthDev/walletauth/actions/runs/48329860173)

## Coordinated draft recovery

- The synchronization retry succeeded, and the separate `0.1.1` version bump reached CLI `main` at `6682ed004e8cb4b68b2645bbee83db0a5200d400`. [CLI sync PR #2](https://github.com/WalletAuthDev/cli/pull/2)
- The first coordinated run passed build, compatibility and attestation. Its draft job failed with `GitHub draft creation is unconfirmed` after the create request succeeded because the draft was not yet visible in the release list. [First attempt](https://github.com/WalletAuthDev/cli/actions/runs/48487997236/attempts/1)
- The failed-job retry completed draft `476261829` from the original run's attested candidate. GitHub reported all five assets uploaded, the draft still private, and the tarball SHA-256 `20435fd0171f38e9e2a2b467474bd6f80c2786318b7db60b9baf0f8adc944299`. The staging job was skipped in both attempts. [Draft recovery](https://github.com/WalletAuthDev/cli/actions/runs/48487997236/attempts/2)
- Draft preparation now validates the create response and uses the returned release ID to upload missing assets. The regression test covers a new draft that has yet to appear in the release list and rejects an asset with an unexpected digest when resuming a partial draft.

## Recovery before npm staging

- The maintainer ran `npx --yes npm@11.21.1 stage list walletauth-cli` and reported no staged versions. GitHub reported that the staging job was skipped in both attempts of run `48487997236`. Its five-asset draft and retained candidate are still available.
- The reviewed recovery path uses the existing trusted publisher workflow and the protected `npm-staging` environment. It accepts the original run and reviewed tarball digest, verifies the complete unpublished draft, and requires every prior staging job for that candidate to have been skipped. The recovery receipt identifies the original build and the new staging run. Reconciliation checks the matching attested tarball and the actual staging run's npm provenance separately.
- Local recovery fixtures exercise prior attempts, mismatched provenance and unchanged normal staging. The workflow lint and 17 focused tests passed. No hosted recovery run was requested during local preparation.

## Draft visibility during hosted recovery

- The first dispatched recovery passed the retained candidate checks and stopped at `Recovery needs a complete GitHub draft`. Its staging job was skipped. The maintainer supplied the failing line, and a separate authenticated API check confirmed the original draft and all five assets were still present. [Failed recovery](https://github.com/WalletAuthDev/cli/actions/runs/48506536456)
- GitHub's release-list endpoint omits drafts for credentials without push access. Recovery now checks candidate history with its read-only token and requires the existing draft job to verify the full draft before staging. The protected publication job also checks the complete matching draft when the read-only inspection can see only public releases. Staging and publication each require their existing environment approval. [GitHub release-list documentation](https://docs.github.com/en/rest/releases/releases#list-releases)
- The first full local check hit the previously observed one-millisecond session-lifetime assertion in `tests/app/agent.test.ts`. The test passed on an isolated rerun.

## Upstream ownership for coordinated staging

- The maintainer requested that release workflow fixes start in `WalletAuthDev/walletauth` and flow through protected CLI synchronization, with human testing at the pending npm stage. CLI PR #9 was closed. CLI `main` still held the malformed reconciliation workflow and the reviewed publishing workflow. Their exact observed SHA-256 digests bound initial adoption in the synchronization manifest. [Failed CLI workflow](https://github.com/WalletAuthDev/cli/actions/runs/48729690161)
- The sync allows the two coordinated release files, lints both before requesting workflow write access, and queues the exact downstream PR only when the ruleset requires the strict GitHub Actions verification check. The optional staging recovery request selects original run `48487997236` and its attested `0.1.1` tarball. Both of that run's staging jobs and the first dispatched recovery's staging job were skipped.
- GitHub reported CLI auto-merge disabled and a required reviewer on `npm-staging`. The owner must enable auto-merge, authorize the App workflow permission, and configure automatic staging on `main`. Human testing and npm publication approval then use the staged tarball and its receipt. The protected GitHub `release` approval follows publication verification.

## Reconciliation and upstream monitoring

- The owner saved the CLI automation settings. CLI synchronization and recovery staging succeeded. After the maintainer tested and approved `walletauth-cli@0.1.1` on npm, manual reconciliation used recovery staging run `48738503673`. The `inspect` job passed, and `publish` waited on the protected GitHub `release` environment. The release was still a draft when checked. [CLI staging run](https://github.com/WalletAuthDev/cli/actions/runs/48738503673) · [CLI reconciliation](https://github.com/WalletAuthDev/cli/actions/runs/48908720989)
- The proposed upstream schedule reads job status from `walletauth`, `cli` and `skills` twice an hour. The local run against GitHub reported all three repositories and the pending CLI publication. Simulated API responses exercised success, approval waits, failed jobs and API errors.
- Local verification passed 47 Python tests, `python3 scripts/check_harness.py`, and `actionlint` for `.github/workflows/release-chain-status.yml`. The scheduled workflow starts after its upstream PR merges to `main`.

## GitHub publication and Skill catalog promotion

- The maintainer approved the `release` deployment. Reconciliation completed successfully in `inspect`, `publish`, and `catalog`, and GitHub published `v0.1.1` with its five reviewed assets. The bot opened catalog PR #1, and `WalletAuth Skill verification` passed. A local byte comparison independently matched the PR's three Skill files and release record to the public npm tarball. [CLI reconciliation](https://github.com/WalletAuthDev/cli/actions/runs/48908720989) · [GitHub release](https://github.com/WalletAuthDev/cli/releases/tag/v0.1.1) · [Skill catalog PR](https://github.com/WalletAuthDev/skills/pull/1)
- The open PR had no auto-merge request. The repository allowed auto-merge, but its active `main` ruleset lacked the status-check requirement. The existing workflow also looked only for classic branch protection. The upstream workflow now uses active branch rules and requires a pull request, the strict `WalletAuth Skill verification` check from GitHub Actions, and the repository's auto-merge setting before queuing the exact PR head. The maintainer was asked to add that strict check to the existing Skills ruleset.
- Local verification passed 17 focused release and synchronization tests, 47 Python tests, the harness, workflow lint, and a filter fixture that checked approved and incomplete policies. Hosted verification of the workflow change follows upstream review and synchronization.
- The maintainer reported that the manual Skill `0.1.1` test passed. GitHub records `WalletAuthDev` merging catalog PR #1 as `865210fc70b54b45bea325cd39af9460d369f7fc` on December 12, 2026 UTC. The release record on `WalletAuthDev/skills/main` matches `v0.1.1` and the reviewed tarball SHA-256, and the catalog's post-merge verification passed. [Merged Skill catalog PR](https://github.com/WalletAuthDev/skills/pull/1) · [Post-merge verification](https://github.com/WalletAuthDev/skills/actions/runs/48911315263)

## Monitoring and ruleset follow-up merge

- The approved `ed1015e` revision passed both required upstream checks. `WalletAuthDev` merged upstream PR #33 as `1d7c7a42488f9ce097e9a4ade888315b4a72d37c` at `2026-12-12T01:45:07Z`. The already accepted US-006-04 story retains its original acceptance metadata. [Upstream PR](https://github.com/WalletAuthDev/walletauth/pull/33) · [Required CI](https://github.com/WalletAuthDev/walletauth/actions/runs/48914289827)
- Upstream synchronization passed. The App merged CLI PR #11 after its required check, and the CLI post-merge checks passed. The Git blob for `reconcile-release.yml` on CLI `main` matches the upstream template at the merged commit. [Synchronization](https://github.com/WalletAuthDev/walletauth/actions/runs/48914842718) · [CLI PR](https://github.com/WalletAuthDev/cli/pull/11) · [CLI post-merge checks](https://github.com/WalletAuthDev/cli/actions/runs/48914945207)
- GitHub marked the WalletAuth release-chain monitor active. The first manual dispatch from `main` passed. The active Skills `main` ruleset still lacked the required check when inspected, so automatic promotion of a future Skill needs that GitHub setting. [Monitor verification](https://github.com/WalletAuthDev/walletauth/actions/runs/48916698426)
