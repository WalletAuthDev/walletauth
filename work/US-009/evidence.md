# Verification evidence — US-009

Status: PASS

## Context and provenance

WalletAuthDev approved US-009 and its 18 criteria on 2026-12-28. The branch starts from the verified US-008 acceptance record `9337d71` on upstream `c5c9d8b`. The tested implementation is `620a4df416c2f91ba12d46d574425bf546c7d8c4`.

## Verification

- The baseline harness validated 23 stories after READY. All 48 harness self-tests passed. The prior upstream website snapshot `62c0342f4842ef8c515065901fd936230ced4cfb` verified against its manifest and contained 36 HTML documentation paths. The [retirement map](../../website/sources/retired-urls.json) accounts for all 34 removed paths and identifies their five-page destinations.
- `bash website/scripts/verify.sh` exited 0 with five website tests. It checked repeatable bytes, route retirement, HTML and Markdown parity, verified files, playbook examples, search and Lighthouse. The local website suite used pinned Hugo 0.172.3, pinned Hextra, FlexSearch and Chromium 156.0.8078.79. The curated index used 186 tokens and the new homepage used 328 in the retained-release build.
- The public `walletauth-cli@0.1.4` npm tarball matched the retained reviewed digest `82e12b362bf7b806693e07fd54f7f14796574f45c3fba369539ac635469e5a1a` and matched the exact public GitHub tarball byte for byte. A clean pinned global npm install into a disposable writable prefix reported `0.1.4`. The retained artifact installed the complete project Skill for Codex, Claude Code and OpenClaw. Matching doctor returned `{"status":"success","version":"0.1.4"}` and the mismatched diagnostic exited 2. Setup and diagnostics created no wallet runtime.
- `AGENT_AUTH_TEST_EXECUTABLE=<verified executable> node_modules/.bin/vitest run tests/app/agent-distribution.test.ts tests/app/hosted-url-contract.test.ts` exited 0 with 10 tests. The first-use fixture returned the permitted `Onboarding fixture` application, an empty success for the independent wallet and a missing-scope failure without an application collection. The application table was identical before and after those reads. The original owner reused the same public identity on a new session, and the repeated registration reconciled the same client without a second secret.
- A local transfer rehearsal used the actual retained Pages checkout and built the five-page target with the retained verified release input. The 36-to-five transfer removed the old guide and left Skill history intact. Repeating transfer was unchanged. Restoring the eligible prior snapshot returned all 36 routes, the exact prior manifest and the reviewed Pages workflow bytes.
- `bash scripts/verify.sh` exited 0 with the complete-diff scope check. It ran 48 harness self-tests, 41 structure fixtures, 384 product tests, 91 browser tests, 30 distribution fixtures, 15 installed-package tests, all three resolver fixtures, and five website tests. The full run used Node 24.22.3 and installed Chromium. Only website prose was copyedited afterward. On final website revision `6b6bdd4a6838d799a78b104f510a480dd83a6bcd`, the complete website suite passed again with SEO 100 and performance 95–98 across the five tested routes.
- Complete diff scope check and whitespace check passed. The prior US-008 acceptance record is declared in scope, ready to carry forward with the next approved PR.

## Acceptance matrix

| Criterion | Observed result |
|---|---|
| AC-01 | Builder emitted exactly `/`, `/get-started/`, `/skills/`, `/cli/` and `/api/`. Main navigation had the five labels in order at 1440, 390 and 320 CSS pixels. No sidebar or pager adds a documentation page. |
| AC-02 | Chromium loaded each full article with JavaScript disabled. The validator compared the initial HTML text with the complete Markdown content. Local anchors navigate directly inside each page. |
| AC-03 | All 16 capability headings had one unique ID in the expected order. Browser tests exercised direct fragments, keyboard link activation and Back. Each interface contains its own workflow, command or operation index. |
| AC-04 | Home title, restriction and Get Started appeared above the fold at 1440 × 900 and 390 × 844. All pages reflowed at 320 CSS pixels. Both themes passed the Home accessibility audit and the browser checks retained visible keyboard focus. |
| AC-05 | Local search queries for list applications, walletauth list and GET /api/applications returned clickable results at the matching Skills, CLI and API examples. |
| AC-06 | A clean pinned npm install and supported project target installs used the reviewed released bytes. Codex, Claude Code and OpenClaw each installed all three matching Skill files. The setup and diagnostic checks created no wallet state. |
| AC-07 | First-use CLI fixtures exercised new and returning identities and three distinct outcomes. The selected owner saw only its known application, another owner saw an empty collection, and a denied scope produced a failure without a list or any application mutation. |
| AC-08 | A mismatched version returned exit 2. Installed CLI tests rejected untrusted TLS and incompatible/disabled issuers before creating local identity state. The read task stopped when the test issuer removed read permission. |
| AC-09 | Skills lists the public catalog Skill and the repository-local delegated companion. It includes read, consent and mutation prompts with authority and recovery. Browser integration used actual human-wallet consent before a delegated listing. |
| AC-10 | The command comparison found all 16 reviewed commands or utilities and all 25 parser/wrapper flags. Example validation rejected unknown options. Published npm, on-demand and release-tarball checks agreed on the reviewed artifact; existing integration tests exercised actual flags including registration reconciliation, device authorization and machine options. |
| AC-11 | Compared 37 distinct templates and 46 method/path pairs with US-008. The website test requires exactly those 46 entries with method-specific examples. Reviewed the actual browser and protocol dispatchers and exercised their existing integration suites. |
| AC-12 | Controlled TLS fixture discovered the exact issuer, exchanged an authorized OIDC code, verified signed identity and used a permitted application grant. Existing grant and application tests confirmed read-only mutation denial, cross-wallet isolation and machine self-only authority. |
| AC-13 | The examples require an authorized IAT for registration, preserve the request ID and full metadata, and require exact target consent and confirmation for permanent deletion. Reconciliation in the installed CLI fixture returned the same app without a second client secret. |
| AC-14 | Snapshot inventory and website verification scan public files, search data and logs. Synthetic sensitive-content negatives were rejected. Site behavior contains static documentation, local search and copying. Agent test output omits credential bytes. |
| AC-15 | All 34 retired URLs and their Markdown variants return a genuine 404 in the isolated static server. Each replacement fragment resolves. The local transfer rehearsal checked the comparable generated route set and restoration. |
| AC-16 | The sitemap and HTML and Markdown inventories contain exactly the five canonical pages. Each counterpart links back. The curated and complete machine-readable indexes point to the new pages, and both token budgets passed. |
| AC-17 | Two identical pinned builds had the same paths, digests and manifest. The builder validated links and heading IDs. The Skill mirror validated complete exact bytes and rejected a changed historical artifact. |
| AC-18 | The checks, screenshot captures and redacted CLI outcomes are recorded here. The retained snapshot rollback was rehearsed locally. Verification of the five new public pages and retired URLs follows the authorized merge and deployment. |

## Review

Reviewed the exact branch diff against the approved scope, product contract, actual CLI parsing and API handlers. The browser evidence includes desktop light and dark Home and the 390-pixel Get Started page at `/workspace/scratch/us-009-screenshots/`. The review preserves the canonical identity-service routes and publication workflow. The prior Pages deployment's website history and the release catalog are independent of the new documentation routes.

## Known limitations

The full local suite exercised system Chromium. Live Railway service verification and any identity-service activation are separate from this website story. Fresh release resolution reached the GitHub attestation check, but the Cloud Sigstore verifier could not initialize. The local publication and rollback rehearsals used the already verified retained Pages release input and exact published package. The existing production release verifier retains its checks.

## Human acceptance

WalletAuthDev approved `33660156bc81c3a98a70cd37d4a45aece1b51089` for the upstream PR and CI. Harness and product verification and PR path scope both passed. WalletAuthDev merged PR #43 on 2026-12-28 at 02:32:18 UTC as `5b7c4e33885f188e6f4d58e6fad1b10d342933a9`. [PR #43](https://github.com/WalletAuthDev/walletauth/pull/43) · [Required CI](https://github.com/WalletAuthDev/walletauth/actions/runs/52209519925)

The merge-triggered website build and transfer succeeded. Pages deployed destination `9a4ea9bedb3eb3fe0614144bb94eeafca430bf2c` and reported successful verification of canonical public resources. [Upstream publication](https://github.com/WalletAuthDev/walletauth/actions/runs/52210213506) · [Pages deployment](https://github.com/WalletAuthDev/walletauthdev.github.io/actions/runs/52210329041)

## Five-page copy refresh

WalletAuthDev supplied replacement Markdown for Home, Get Started, Skills, CLI, and API. The follow-up starts from merge `5b7c4e3` and carries the accepted story record `7ffbabb`. The tested implementation is `ddd682c528f7d88a51345c1ac3c0810e83d0060f`.

The five articles use the supplied titles, examples and guidance. Cross-file Markdown links now address the five site routes and their section anchors. The release version, hashes and download URLs come from the verified build input. The Home layout places the primary action and availability note ahead of the secondary introduction so they fit above the fold at narrow widths.

- `bash website/scripts/verify.sh` passed all three resolver fixtures and five website tests when run alone. Browser checks covered 320, 390 and 1440 pixels, no-script navigation, local search, code copying and Markdown parity. The audit returned SEO 100 and performance 95–98 across the five pages. The preceding run observed transient Lighthouse performance below 90 under concurrent local verification.
- The retained-release build and current Pages manifest had different digests for every one of the five HTML and Markdown pairs. The release metadata and all six downloadable Skill files matched. The API inventory test covered all 46 method and path pairs.
- Two full `bash scripts/verify.sh` attempts reached the existing application test suite. The first passed all 384 product tests and 90 of 91 application browser tests. The isolated MetaMask retry reproduced the failure: its SDK install modal intercepted the application’s Cancel button. The second attempt passed 383 of 384 product tests and stopped on a database-reset test that exceeded its 5-second limit. It timed out again in isolation. The copy-refresh diff does not touch the application, its dependencies or either test.
- The complete scope, harness metadata and whitespace checks passed. Hosted CI and production publication for the copy refresh await review.
