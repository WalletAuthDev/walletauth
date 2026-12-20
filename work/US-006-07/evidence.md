# Verification evidence — US-006-07

Status: PASS

WalletAuthDev approved US-006-07 and all 30 acceptance criteria as READY on 2026-12-20. The delivery branch starts from recorded US-006-06 acceptance `b4351ab` over upstream merge `bb25222`.

## Verification

- The baseline harness passed with 21 stories and 48 self-tests. The baseline full run reached browser verification, where the Playwright browser was missing. The Cloud network denied that download. The verification retry uses system Chromium 156.0.8078.79 and the same browser test suite.
- The focused `bash website/scripts/verify.sh` passed with the pinned Hugo 0.172.3, Hextra 0.13.0, and FlexSearch 0.8.143. The release fixtures passed and the site verification passed all three tests. Lighthouse SEO scores were 100 for the homepage, management task and Skill reference. Performance scores were 93, 93 and 94.
- The verified public v0.1.4 npm release passed all five `tests/app/agent-distribution.test.ts` tests when selected through `AGENT_AUTH_TEST_EXECUTABLE`. Its retained public tarball matched the SHA-256 in the catalog. All three catalog files matched the pinned website fixture bytes and the released CLI's project-level Skill installer recognized both complete packages. `doctor --skill-version 0.1.4` passed without initializing a wallet. The mismatched version exited with status 2.
- System Chromium captured the desktop and mobile homepage. Visual review identified a theme logo URL without a selected asset. The final screenshots were captured after removing that broken image and checking the rendered images. The issuer notice was checked at 1440, 390 and 320 CSS pixels.
- `actionlint` passed on the source and destination deployment workflows. `python3 scripts/check_harness.py`, the production dependency check and `git diff --check` passed.
- A documentation-only edit in the selected `knowledge/` input built with identical release metadata. The rehearsal deployed the original local snapshot, transferred the editorial revision, then restored and verified the original exact manifest and files.
- `bash scripts/verify.sh` exited 0 on the implementation recorded at `99313169023f2f3e9c4855d5807ff38733d03a70`. It passed 48 harness tests, 41 structure fixtures, 379 product tests, 91 browser tests, distribution verification and the website suite. The effective browser was system Chromium because the Cloud denied the pinned Playwright download. The final Lighthouse run scored 100 SEO and 93 performance for each selected page. Hosted CI is pending finished-result review.

## Acceptance matrix

| Criterion | Evidence |
|---|---|
| AC-01 | Anonymous local HTTP and rendered semantic homepage. Browser and Googlebot user-agent responses matched exactly. |
| AC-02 | No-script viewport, keyboard and focus checks at 1440, 390 and 320 CSS pixels, with reviewed desktop and mobile renders. |
| AC-03 | Hugo primary menu order and complete local HTML navigation traversal. |
| AC-04 | Headless local search, clipboard comparison, 4.5:1 issuer-notice contrast in light and dark, and no-script link checks. |
| AC-05 | Required task headings validated before rendering. HTML and Markdown text parity checked after rendering. |
| AC-06 | Released v0.1.4 matches both complete Skill packages. Compatible doctor succeeds and mismatch fails before credentials. |
| AC-07 | The version-transition fixture changes the shared issuer statement. The next site and mirror reflect it and retained pinned files preserve the prior bytes. |
| AC-08 | Per-page HTML canonical, discovered alternate, resolved Markdown links and text parity checks. |
| AC-09 | Curated index links to the listing task and broad knowledge. Homepage and index used 299 and 237 `cl100k_base` tokens in the verified fixture. |
| AC-10 | Exact sitemap membership, robots allow policy, homepage structured data and SEO audits. |
| AC-11 | No verified publishable OpenAPI artifact was found. The build emits no OpenAPI artifact or link and points readers to issuer metadata. |
| AC-12 | Duplicate path warnings are fatal. Broken links, orphaned pages, content digest changes, and unexpected files fail validation. Two builds matched byte for byte. |
| AC-13 | CLI command examples checked against the owning executable help. Invalid listing and doctor flags rejected. API guidance reviewed against issuer and application contracts. |
| AC-14 | A single canonical `walletauth` Skill appears in the catalog and verified output. Onboarding and agent index link to release evidence. |
| AC-15 | Exact current and pinned file digest checks, relative reference validation and negative modified-file fixture. |
| AC-16 | Version transition retained the previous mirror. Conflicting bytes and a restored withdrawn record were rejected. |
| AC-17 | The v0.1.4 consumer recognized the complete catalog and website fixture packages in two isolated project scopes. |
| AC-18 | Draft, pending npm, incomplete verification and changed Skill bytes fail closed. Withdrawal removes the current recommendation and mirror access for that version. |
| AC-19 | The released CLI listed the expected created client on the controlled issuer. The peer wallet's list was empty and its target read was rejected. |
| AC-20 | Released-CLI unsupported issuer and foreign target cases, application authorization tests, and the public task's explicit stop conditions. |
| AC-21 | Registration guide and existing management tests requiring separate registration permission and rejecting IAT/token/cookie substitutions. |
| AC-22 | Released-CLI self-only machine-access tests and public explicit assignment, sibling-client and deletion constraints. |
| AC-23 | Exact public inventory and shared credential marker scan, including synthetic rejection, with website verification output and evidence scanned before printing. |
| AC-24 | Five preferred unbranded responses checked against the opening answer and its qualifications. |
| AC-25 | Canonical navigation for each intent, local search for application listing, link traversal and manual review of comparisons. |
| AC-26 | Component impact in the plan and a documentation-only transfer with an identical release record. |
| AC-27 | Staged versus public provenance fixtures and actual controlled enabled and disabled issuer tests with the released CLI. |
| AC-28 | Source and release event paths, protected branches, pinned policy, validated snapshot and narrowly scoped credential checks. Live P2-v2 deployment is a separate gate. |
| AC-29 | The scheduled build uses the same snapshot creation and transfer path as the release trigger. A newer verified fixture advances the snapshot and a repeated identical build creates no transfer. |
| AC-30 | Local eligibility and rollback rehearsal, retained Skill digests, public verification failure fixtures and rejection of an older recommendation. |

## Review

Reviewed the complete branch diff, destination credential gates, retained snapshot transitions, documented authorization boundaries and responsive renders. The scope check passed against upstream `main`.

## Known limitations

The branch introduces policy `P2-v2` because it can publish a complete verified Skill mirror and fingerprinted local theme assets. The source workflow checks the exact destination infrastructure before preparing a transfer. A live release-resolution probe reached GitHub artifact attestation verification, but this Cloud environment could not initialize Sigstore. The released npm executable, catalog files and fixture publication were verified independently of that probe. Production activation and public retrieval will be verified after authorization under `P2-v2`.

## Human acceptance

WalletAuthDev approved `d177a8f8f4021f33f3ee567be1282b3eeb0d1fd3` for upstream PR and CI. Harness and product verification and PR path scope both passed on that revision. WalletAuthDev merged PR #39 at 2026-12-20 05:32:30 UTC as `9d5a20fbf4d533ebcf0062e4b6f6e47876fc9d79`. The post-merge website build and transfer skipped under the proposed P2-v2 workflow. [PR #39](https://github.com/WalletAuthDev/walletauth/pull/39) · [Required CI](https://github.com/WalletAuthDev/walletauth/actions/runs/50582325991) · [Post-merge run](https://github.com/WalletAuthDev/walletauth/actions/runs/50586445034)

## Automatic publication follow-up

The maintainer directed that protected upstream merges publish automatically through the existing P2-v1 setup. This change supersedes the proposed P2-v2 rollout above. The installed Pages workflow is byte-identical to the canonical bootstrap. Its SHA-256 is 364a167f2e571db981eb2e84b678eb3dd25fdae7c0f035bd78e150f57cc5929f. The two GitHub deployment environments use branch policies. The destination has the existing publisher App in the active main ruleset.

- A local rehearsal cloned the current Pages checkout, removed its remote, and built from the known release fixture using its existing snapshot. The release preparation migrated the schema 1 snapshot to schema 2 while keeping policy P2-v1. It staged 91 public resources and exactly three verifier changes under .github/scripts. The installed workflow bytes matched and the copied verifier validated the new manifest. The second preparation returned unchanged.
- The focused website suite passed. It exercised a legacy snapshot, a mismatched destination workflow, an unsafe verifier destination, successful installation and verification, a repeated no-op and rejection of a legacy downgrade.
- The full repository verification exited 0 on implementation d3e9dfdb64b3fd03c03bc3303a0d9e1672428a40. All 379 product tests, 91 browser tests, distribution checks and website checks passed. The browser run used installed system Chromium. Workflow lint and complete-diff scope checks passed.

Hosting has not been exercised with the follow-up revision. The source workflow requires a successful verified build on protected main and prepares the complete destination commit before creating the existing Contents-write token.

## Pages license verification correction

WalletAuthDev merged PR #40 as `ed3d7865f2eab0384988b0a46f4e36b384700ecd`. The upstream run built and automatically transferred the new 91-file website. The Pages deploy step succeeded and its public-resource verification step failed. GitHub's downloadable log was inaccessible from Cloud. [Upstream run](https://github.com/WalletAuthDev/walletauth/actions/runs/50590590935) · [Pages run](https://github.com/WalletAuthDev/walletauthdev.github.io/actions/runs/50590672321)

The exact deployed verifier reproduced a KeyError for both extensionless Skill license URLs. The upstream correction uses the file's own suffix or extensionless name. The regression passed for both paths and confirmed that the verification still rejects incorrect MIME types and modified bytes. A local replay verified all 91 resources and the HTTPS redirect against a copy of the published snapshot. The transfer rehearsal staged only `.github/scripts/production.py` and `publication-manifest.json`, which triggers the existing Pages workflow.

`bash scripts/verify.sh` exited 0 for the implementation at `efd936b46bb4de63ea58ba4c6bb92759089bd961`. It passed the 379 product tests, 91 browser tests, distribution checks, and website suite. The browser tests used installed system Chromium. The full-diff scope check passed. The live deployment result is recorded below.

## Verified production publication

WalletAuthDev merged PR #41 at 2026-12-20 13:00:57 UTC as `bf432f80f2cac0fdaa558d9c06ee6004071916fe` after both required checks passed on `e998cc0759b39bad0d8493f37ea9577a11d4773a`. [Upstream PR](https://github.com/WalletAuthDev/walletauth/pull/41) · [Required CI](https://github.com/WalletAuthDev/walletauth/actions/runs/50627521900)

The merge-triggered build and transfer succeeded under P2-v1, advancing Pages to `84cc4bd612fecb1c257a9d0cd01eaabeb9128026`. The downstream push triggered Pages deployment. GitHub recorded a successful deployment to `https://walletauth.dev/` at 2026-12-20 13:02:20 UTC. The canonical public-resource check passed against the manifest's 91 files, including both Skill license paths, and the HTTP-to-HTTPS redirect. [Upstream publication](https://github.com/WalletAuthDev/walletauth/actions/runs/50628456673) · [Pages verification](https://github.com/WalletAuthDev/walletauthdev.github.io/actions/runs/50628546747) · [Published manifest](https://github.com/WalletAuthDev/walletauthdev.github.io/blob/84cc4bd612fecb1c257a9d0cd01eaabeb9128026/publication-manifest.json)
