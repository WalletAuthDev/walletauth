# Verification evidence — US-006-05

Status: PASS

## Context and provenance

- `WalletAuthDev` approved the story as READY in chat on 2026-12-12 (Asia/Shanghai).
- GitHub reports that `coordinated-release` has exactly one deployment branch rule, `main`, and no required reviewers. The older `release` environment still has required reviewers.
- The baseline harness and 17 reconciliation and synchronization tests passed before implementation.
- The implementation revision checked by the full local suite was `73d1b39fe97ed15664801050fe0932aadda67bc5`. Local verification used Node.js `22.23.5` and the Cloud environment's system Chromium through the existing Playwright override.
- The maintainer approved `a931cc96890a43833235269a8b5c0c5ade9d7467` for upstream PR and CI. Both required checks passed on that exact revision. [Upstream CI](https://github.com/WalletAuthDev/walletauth/actions/runs/48943316073)

## Acceptance matrix

| Criteria | Result | Evidence |
| --- | --- | --- |
| AC-01 | Existing path verified | The synchronization fixtures passed, and the live CLI rules require GitHub Actions' strict `WalletAuth CLI verification`. Upstream PR #33 and the resulting CLI PR #11 demonstrate the reviewed upstream merge and automatic downstream merge. The stable-version staging workflow is unchanged. |
| AC-02 | Runbook checked and locally exercised | npm 11.21.1's download command writes the version and stage ID in the tarball filename. With the published `0.1.1` tarball as a fixture, the recorded SHA-256, embedded Skill extraction, isolated install, and `walletauth doctor --skill-version 0.1.1` all passed. No live stage was created. |
| AC-03, AC-04 | Local checks passed | The workflow test asserts scheduled reconciliation, protected CLI `main`, verified npm, and the coordinated environment. It also checks the older publisher's `release` binding. GitHub confirms the new environment allows only `main` and has no reviewers. |
| AC-05 | Existing path verified | The catalog tests passed. GitHub confirms the Skills ruleset requires strict `WalletAuth Skill verification` from GitHub Actions, and the repository allows auto-merge. |
| AC-06 | Local checks passed | The reconciliation fixtures cover absent npm versions, mismatched provenance and bytes, incomplete or substituted draft assets, and idempotent catalog promotion. |

## Verification

- `bash scripts/verify.sh` exited 0. It passed 47 Python harness tests, 41 dependency fixtures, lint, typecheck, 379 application tests, the build, 91 Chromium tests, and the CLI release and packaging checks.
- Workflow lint passed for `reconcile-release.yml` and `sync-cli.yml`. The complete diff passed the declared scope and whitespace checks.

## Review

- A fresh review of the complete diff confirmed that the CLI release template and its regression test are the only executable changes. The publish script still checks the exact npm tarball, provenance, staging receipt, and complete matching GitHub draft before promotion.

## Known limitations

- The synchronized workflow is present on CLI `main`. Verify automatic publication and Skill promotion on the next approved version bump.

## Human acceptance and synchronization

- `WalletAuthDev` merged PR #34 at `2026-12-12T06:52:03Z` as `d59205026bb2ee8da04d6199de34a2146fd561a8` after both required checks passed. [Upstream PR](https://github.com/WalletAuthDev/walletauth/pull/34)
- Synchronization run `48943857941` passed. The App merged CLI PR #12 as `a1f2f009f92e257d4e94aaf4978d0e57e729031c` at `2026-12-12T06:52:56Z` after CLI verification passed. The push checks also passed. [Sync run](https://github.com/WalletAuthDev/walletauth/actions/runs/48943857941) · [CLI PR](https://github.com/WalletAuthDev/cli/pull/12) · [CLI push checks](https://github.com/WalletAuthDev/cli/actions/runs/48943936760)
- The Git blob for `.github/workflows/reconcile-release.yml` on CLI `main` matches the merged upstream template. The publish job uses `coordinated-release`, which allows only `main` and has no required reviewers. The CLI manifest remains at `0.1.1`.

## 0.1.2 version-bump rehearsal

- The proposed patch bumps the package, package lock, compatibility record and canonical Skill to `0.1.2`. The npm registry returned 404 for that version, and the CLI repository had no `v0.1.2` tag when checked.
- Synchronized `4ba9e28f5c8172b972a9a71f43d0ed9a9e8171b7` into a disposable clone of CLI `main`. Local lint and typecheck passed. The coordinated candidate builder packed and verified `walletauth-cli-0.1.2.tgz` with its matching Skill, SBOM and security report. All four distribution tests passed, and offline `npm exec` reported `0.1.2`.
- The harness, 21 release and synchronization fixtures, and upstream path-scope check passed. The rehearsal stayed local. The reviewed version bump must merge upstream before GitHub can stage the hosted candidate for the maintainer's npm test and approval.

## 0.1.2 hosted recovery and 0.1.3 trigger verification

- npm published `0.1.2` at `2026-12-12T08:07:10Z`. GitHub showed no reconciliation run for the next two scheduled slots. Manual reconciliation from the original staging run `48949740187` passed all three jobs and published the draft. The sync App merged Skills PR #2 after its required check, and the catalog post-merge check passed. [Reconciliation](https://github.com/WalletAuthDev/cli/actions/runs/48961583897) · [Skills PR](https://github.com/WalletAuthDev/skills/pull/2) · [Catalog verification](https://github.com/WalletAuthDev/skills/actions/runs/48961782998)
- The `0.1.3` workflow starts when a successful first-attempt staging workflow completes on CLI `main`. It selects that exact retained receipt and checks public npm once a minute for up to one hour. After that window, the existing schedule or an authorized manual dispatch can reconcile the receipt. Receipt, tarball, provenance, GitHub draft and downstream verification gates remain in effect.
- The local CLI synchronization rehearsal built `walletauth-cli@0.1.3` with the matching Skill and passed all four distribution tests, including offline npm execution. Workflow lint, 22 release and synchronization fixtures, and exact path scope passed. The watcher fixture tests pending publication, delayed publication, and bounded waiting.
- `bash scripts/verify.sh` passed, including 379 application tests and 91 browser tests. A separate shell fixture exercised selection of the exact completed staging run, an absent staging receipt, and an API error. The exact trigger and scope passed standalone rechecks on the final source diff.
- `WalletAuthDev` merged upstream PR #36 at `2026-12-12T11:18:49Z` as `4bf0c5c7d8fa2b2a4d7bebf4403c45bcebd2f902`. Both required checks passed on `8e9386355694ef720df699d0383c35326779c0ca`. The first hosted verification hit the existing one-millisecond agent session assertion; the rerun on the same commit passed. [Upstream PR](https://github.com/WalletAuthDev/walletauth/pull/36) · [Required CI](https://github.com/WalletAuthDev/walletauth/actions/runs/48967111458)
- The sync App merged CLI PR #14 as `f6c4e952de7ac0ff0cfee882d110f7908ca66ea2` after CLI verification passed. Staging completed on run `48967977286` and kept the exact receipt and candidate. The GitHub draft tarball SHA-256 is `f18cfcc260fac5a5cdd4ab30489bbb564797ee6107737d7e6cecfb24b2bb31f0`. The staging completion event automatically started reconciliation run `48968230324`. [CLI sync PR](https://github.com/WalletAuthDev/cli/pull/14) · [Staging](https://github.com/WalletAuthDev/cli/actions/runs/48967977286) · [Automatic reconciliation](https://github.com/WalletAuthDev/cli/actions/runs/48968230324)
- The automatic watcher completed at `2026-12-12T12:23:09Z` with npm publication still pending. After the maintainer reported npm approval, the registry showed `0.1.3` published at `2026-12-12T15:23:35Z` with provenance and the original staged digest. A manual reconciliation dispatch used the same staging run and passed all three jobs. GitHub published `v0.1.3` at `2026-12-12T15:26:06Z`. [GitHub release](https://github.com/WalletAuthDev/cli/releases/tag/v0.1.3) · [Recovery reconciliation](https://github.com/WalletAuthDev/cli/actions/runs/48991273811)
- The sync App merged Skills PR #3 as `a0cb54d458f4a7fd965a5a48fc8e3a4549f3292c` at `2026-12-12T15:27:13Z` after the required verification passed. The check on catalog `main` also passed, and a local byte comparison matched all three Skill files on `main` to the verified npm tarball. [Skills PR](https://github.com/WalletAuthDev/skills/pull/3) · [Catalog verification](https://github.com/WalletAuthDev/skills/actions/runs/48991495442)
- The 16:23 UTC schedule was observed through 16:38 UTC. GitHub returned no new scheduled run in that window. The public release and catalog merge had already completed through the manual dispatch. [Reconciliation run history](https://github.com/WalletAuthDev/cli/actions/workflows/reconcile-release.yml)

## 0.1.4 version-bump rehearsal

- The package, package lock, compatibility record, and canonical Skill were bumped from `0.1.3` to `0.1.4`. The npm version and GitHub tag did not exist when checked.
- The local sync from `d01577a8602ed5c5dec74888815775343b1a6cb5` into a disposable CLI checkout passed. The coordinated build produced a `0.1.4` tarball with the matching Skill. CLI lint, typecheck, all four distribution tests, and offline `npm exec` passed.
- The harness, 22 release and synchronization tests, scope check, and diff whitespace check passed. The rehearsal created no hosted stage.
- Both required upstream checks passed on approved revision `5cbbe53e084d16c4728cece10180d247a46a1f74`. `WalletAuthDev` merged PR #37 at `2026-12-13T12:45:27Z` as `049f0eb79e050a22109a7b120e0062ed5a0fb3a4`, triggering downstream synchronization. [Version-bump PR](https://github.com/WalletAuthDev/walletauth/pull/37) · [Required CI](https://github.com/WalletAuthDev/walletauth/actions/runs/49110677461) · [Sync run](https://github.com/WalletAuthDev/walletauth/actions/runs/49111208145)
