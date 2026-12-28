# Verification evidence — US-008

Status: PASS

## Context and provenance

WalletAuthDev approved the 16 supplied acceptance criteria and authorized delivery on 2026-12-27. The branch starts from upstream `bf432f8` and the verified US-006-07 production publication record `388b5af`. The tested implementation is `11d05d100d9bd4373a5a66e201360aa40c4360cf`.

## Verification

- The baseline harness validated 22 stories. The first full run completed 379 product tests, 91 browser tests and distribution checks. It reached the website test while the new test was being edited and exposed an invalid relative Playwright request URL. The focused website retry also caught its assertion about generated Markdown links, which use canonical absolute URLs. The final tests request full URLs and check the generated canonical links.
- `node_modules/.bin/vitest run tests/app/hosted-url-contract.test.ts tests/app/agent-distribution.test.ts` exited 0 with nine tests. The same command using `AGENT_AUTH_TEST_EXECUTABLE` selected the retained verified public `walletauth-cli@0.1.4` and exited 0 with nine tests. The TLS listener, trust root, SQLite databases, wallet identities and CLI state were disposable. The subprocesses connected to the fixture through a loopback tunnel restricted to its three authorities. Public DNS was unused.
- `bash website/scripts/verify.sh` exited 0. The generated reference was reached from the homepage in Chromium and from both Markdown onboarding pages. The HTML and Markdown carried identical contract values and restrictions. The suite used pinned Hugo 0.172.3, the pinned Hextra archive, and installed Chromium 156.0.8078.79.
- `bash scripts/verify.sh` exited 0 on the tested implementation with the complete-diff scope check enabled. It passed 48 harness self-tests, 41 structure fixtures, 383 product tests, 91 Chromium browser tests, 30 distribution fixtures, 14 installed-package tests, and all four website tests. Node 24.22.3 and system Chromium ran the local checks. Lighthouse SEO scored 100 for each selected page.
- `python3 scripts/check_scope.py --base origin/main --head HEAD --discover-scope` and `git diff --check` exited 0 for the completed diff. The existing local verification and publication record from US-006-07 was included in scope.

## Acceptance matrix

| Criterion | Observed result and evidence |
|---|---|
| AC-01 | In `website/tests/usage.mjs`, the rendered homepage links to `/reference/urls/`. An agent can follow the homepage Markdown to `/get-started/skill/`, then reach the same reference. The CLI Markdown links to it as well. Both formats agree on `https://walletauth.dev`, `https://id.walletauth.dev`, `https://id.walletauth.dev/api/auth`, `https://id.walletauth.dev/api/applications`, pending hosted availability, and the autonomous test-issuer restriction. The website build also verifies semantic parity for the complete page. |
| AC-02 | The isolated HTTPS fixture served the guidance on `walletauth.dev`. The delegated browser flow and CLI list used `id.walletauth.dev` and the CLI's loopback callback. The only website request was a credential-free GET of `/reference/urls/index.md`. No other hosted authority was contacted. |
| AC-03 | Anonymous GET `https://id.walletauth.dev/api/auth/.well-known/openid-configuration` returned JSON. Issuer and endpoints matched the expected authorization, token, revocation, UserInfo, JWKS and device paths under `https://id.walletauth.dev/api/auth`. The root discovery path returned 404. |
| AC-04 | The HTTPS relying-party fixture exchanged an approved code with PKCE and validated the ID token signature and audience using the advertised JWKS. Issuer `https://id.walletauth.dev/api/auth` and lowercase verified wallet address matched before and after restarting the service with the same database and secret. |
| AC-05 | The test site's signed challenge named `id.walletauth.dev`. Valid SIWE established a session. Signatures for `walletauth.dev` and `unrelated.example` each returned 401 and left the browser without a session. The Chromium sign-in, consent and QR suites used the current frontend. |
| AC-06 | The actual `walletgate-cli` obtained browser and device approval on HTTPS in separate profiles. Each listed the selected fixture application. Denial exited with code 3 and created no credential file. Existing `device.test.ts` and browser tests checked expiry, invalid and declined transactions. |
| AC-07 | The verified public CLI ran against the explicitly enabled fixture, listed the selected owner application, and denied access from an independent wallet in `agent-distribution.test.ts`. On hosted HTTPS with autonomy disabled it returned the compatibility error after anonymous discovery only, without creating protected identity state or calling a mutation. |
| AC-08 | The existing application and grant tests plus real CLI Chromium exercised collection creation and listing and item read, update and deletion. Reads verified creation and the updated representation. A deleted item left the list and could not be read. The independent wallet and read-only grant could not obtain cross-owner access or modify authorized read-only items. |
| AC-09 | The delegated, agent and machine tests exercised separate resources and scopes. Machine access could manage only its approved registration. Sibling/foreign access and IAT issuance were rejected. |
| AC-10 | Altered issuer, token destination or revocation destination failed the anonymous discovery guard in `agent-distribution.test.ts`. No identity state was created. A configured delegated CLI refused to reuse its profile at a second origin before any network request. |
| AC-11 | Separate HTTPS discovery returned `https://self-hosted.walletauth.test/api/auth` and an authorized item read returned that installation's application. Its traffic stayed on that origin. Local loopback suites also passed. |
| AC-12 | The scoped diff changes guidance, tests and work records. It adds one public reference path and links without changing runtime routes, CLI or Skill packaging, profile state, callback handling, existing identifiers, grants, registration storage, or deployment workflows. The existing browser and installed CLI suites exercised the supported journeys. |
| AC-13 | This record names the tested revision, environment, expected and observed URLs, and redacted outcomes. The hosted profile was exercised through controlled TLS. Live availability is pending. |
| AC-14 | Chromium opened `/`, `/#authorize={id}`, `/#cli={id}`, `/#machine={id}`, `/#approve={id}` and `/device` using the normal login, OIDC, management, machine, wallet-dialog and device suites. Fragment views all use the root page. Browser binding, denied and expired transaction tests covered access before and without approval. |
| AC-15 | Hosted trace observed `GET /api/auth/oauth2/authorize` → browser `/#cli={id}` → `GET /api/management/approval/{id}` → authorized `POST /api/management/approval/{id}` → `POST /api/auth/oauth2/token` → credentialed `GET /api/applications` returning the expected app. Pre-approval uncredentialed collection GET and unsigned approval POST returned 401 and 403. The trace omits transaction IDs, query values, session material and tokens. |
| AC-16 | Reviewed the rendered reference, CLI/Skill onboarding and the existing CLI/Skill command paths against the two URL categories. Programmatic service paths use `/api/`. Delegated approval instructions use the links supplied by the service. Unsigned decision and cross-session requests were rejected in the hosted fixture and existing consent suites. |

## Review

Reviewed the complete diff against the attached story, Product Contract and declared paths. Confirmed that the public reference is built by the existing website pipeline and appears in local and crawler navigation. Inspected how the test transport enforces exact fixture hostnames and certificate verification and leaves the CLI callback on loopback. Reviewed the previously recorded Pages publication and the current upstream website path trigger. The complete change requires no release workflow edits.

## Known limitations

The named identity service was verified in an isolated test profile. DNS, certificate provisioning, production service activation and production autonomous access are outside US-008. Local browser checks used the Cloud's installed Chromium. Codex Cloud blocked the proxy tunnel to the separately supplied Railway host before a request reached the service, so live Railway verification remains pending.

## Human acceptance

WalletAuthDev approved `7d49450d38e166a37d253f58222a62643295268b` for the upstream PR and CI. GitHub recorded successful Harness and product verification and PR path scope checks for that revision. WalletAuthDev merged PR #42 on 2026-12-28 at 00:06:29 UTC as `c5c9d8bf4c71d67c3e822b7789a4ac2080bfcaa9`. [PR #42](https://github.com/WalletAuthDev/walletauth/pull/42) · [Required CI](https://github.com/WalletAuthDev/walletauth/actions/runs/52082628991)

The upstream website build and transfer succeeded for the merge. GitHub Pages deployed destination commit `62c0342f4842ef8c515065901fd936230ced4cfb` and passed canonical public-resource verification. The publication manifest includes the guide's HTML and Markdown. [Upstream publication](https://github.com/WalletAuthDev/walletauth/actions/runs/52192451187) · [Pages deployment](https://github.com/WalletAuthDev/walletauthdev.github.io/actions/runs/52192556083) · [Published guide](https://walletauth.dev/reference/urls/)
