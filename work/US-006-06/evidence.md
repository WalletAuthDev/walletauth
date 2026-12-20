# Verification evidence — US-006-06

Status: PASS

## Provenance

- WalletAuthDev supplied the complete story and explicitly approved implementation on 2026-12-15 (Asia/Shanghai).
- The complete local suite passed for `b1a6bfc4dddc39c8482b4983cd681eaea980e54b`. Follow-up workflow-only revision `9435fba7011360de7c810a374a1644094a0d8a7b` passed workflow lint, the exact diff scope check, and a local Git transfer rehearsal with generated Hugo output.
- The source branch is based on `049f0eb`. The baseline harness passed. The maintainer created the public Pages repository. GitHub showed it empty, with Pages disabled, when checked. [Pages repository](https://github.com/WalletAuthDev/walletauthdev.github.io)

## Acceptance matrix

| Criteria | Engineering observation |
| --- | --- |
| AC-01–07, AC-09–12, AC-16–17, AC-21 | The local static site has 20 HTML routes and 20 matching Markdown resources. Tests check task prerequisites, availability, authorization and recovery sections, shared semantic text, and ordinary HTTP retrieval. Hugo renders without a runtime app or credential form. |
| AC-08, AC-13–15, AC-18–20 | Hugo v0.172.3 is pinned to official checksummed binaries. The verified llms.txt output contains 224 cl100k_base tokens, and all entries resolve to generated Markdown. The website links to official Skill and issuer-specific standards. Optional standalone API and discovery resources remain conditional. |
| AC-22–32 | The local preview used the verified hosted 0.1.4 release record. The downloaded npm tarball matched the published digest, its embedded Skill reported 0.1.4, and the installed CLI passed its matching-version diagnostic. Five isolated tests with that public executable verified wallet identity continuity, authentication, application registration, management and denial/recovery. Claude Code and OpenClaw are documented as targets with execution prerequisites. |
| AC-33–48 | The build validates canonical HTML and Markdown relationships, crawler openness, XML sitemap, titles, summaries, WebSite JSON-LD, reachable routes, and internal links. Three pages met both Lighthouse thresholds with SEO 100 and performance 100 in the local pinned Lighthouse environment. |
| AC-49–62 | Release fixtures exercise verified, draft, pending, withdrawn, inaccessible and mismatched sources. The resolver reuses the CLI’s npm and GitHub verification code and requires the recorded Skill digests and the catalog’s GitHub Actions check. Approved main changes, catalog signals, daily reconciliation and authorized dispatch enter the same resolver. No-change transfer deduplicates identical input and output. |
| AC-63–72 | Required upstream verification runs website tests without publishing credentials. Workflow tests and lint check protected main, the P2 opt-in, release event boundaries and write credentials only after snapshot validation. The publisher credential is scoped to the Pages repo. The retained main revision and non-forced push guard against stale writes. |
| AC-73–80 | Repeated clean Hugo builds produced identical snapshot manifests and digests. Local destination Git rehearsals retained deployment infrastructure and history, verified exact received files, skipped an identical snapshot, and rejected invalid or suspicious output. The destination template deploys only `site/`. |
| AC-81–90 | The implementation supplies the destination deployment template, public digest verification with bounded retries, and separately retryable optional IndexNow. Actual Pages settings, DNS, TLS, public HTTP, and webmaster and notification results await separately authorized deployment. |
| AC-91–97 | Local fixtures reject modified manifests, unsafe paths, production transfer of unavailable fixtures, and removed content that remains publicly served. The restore path checks prior Git ancestry plus current release eligibility and policy before transfer. Production recovery and notification execution await the public deployment gate. |
| AC-98–104 | The versioned benchmark includes seven search surfaces and ten prompts with separate classifications. A local reporting fixture verified separate denominators and unavailable handling. No external ranking, citation, or search result is claimed. |

## Verification

- `bash scripts/verify.sh` exited 0 on retry. It passed 48 harness tests, the dependency and scope checks, lint and typecheck, 379 application tests, the build, 91 browser tests, CLI packaging and installation checks, and the integrated website checks.
- The first full run hit the previously observed `tests/app/agent.test.ts:92` one-millisecond session-duration assertion. The full rerun passed with the original assertion and coverage.
- `actionlint` passed on the source release, catalog signal and Pages deployment templates. The final scope and whitespace checks passed.
- Public 0.1.4 reconciliation and Skill verification had succeeded. [CLI reconciliation](https://github.com/WalletAuthDev/cli/actions/runs/49111526116) · [Skill catalog PR](https://github.com/WalletAuthDev/skills/pull/4)
- An ignored local preview under `work/US-006-06/artifacts/preview/site/` was rendered with the observed public 0.1.4 release links and tarball digest. It was used to verify the site’s discovery and exact-snapshot transfer.

## Review

Reviewed the complete diff for scope, authorization and output integrity. The disposable destination rehearsal showed that Hugo output can contain harmless whitespace. The transfer now checks the staged path set instead of applying source whitespace rules to generated files. The corrected rehearsal committed the verified output successfully.

## Known limitations

- The current environment blocked the Sigstore TUF endpoint, so the new live resolver's local cryptographic replay stopped before publication. Its source resolution tests passed with fixtures, and replay of the actual published release in GitHub Actions remains part of separately authorized setup.
- The website has not been deployed. Destination bootstrap, standing P2 approval, environment credentials, Pages settings, DNS and website ownership verification require separate human authorization. External search and platform compatibility observations are limited to the tests recorded above.

## Human acceptance

- WalletAuthDev approved `3b572dfc3334f15b54063ffaa04db8cd38163aa7` for PR and CI. Both required checks passed on that revision. WalletAuthDev merged PR #38 at `2026-12-15T01:22:23Z` as `bb2522219ac2d1c4462b3693c1053f62322f77ae`. [Upstream PR](https://github.com/WalletAuthDev/walletauth/pull/38) · [Required CI](https://github.com/WalletAuthDev/walletauth/actions/runs/49436578139)
- The merge triggered the website publication workflow. Both `build` and `transfer` were skipped. The destination repository still had no branches and Pages was disabled when rechecked. Production setup and verification remain pending. [Website workflow run](https://github.com/WalletAuthDev/walletauth/actions/runs/49437641256) · [Pages repository](https://github.com/WalletAuthDev/walletauthdev.github.io)
