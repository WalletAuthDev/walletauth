# Delivery plan — US-008

WalletAuthDev approved adding and executing the attached US-008 in chat on 2026-12-27. The branch `deliver/us-008-walletauth-domain-contract` starts from upstream `bf432f8` plus the verified US-006-07 production publication record `388b5af`.

## Scope

Add one reusable public domain and URL guide, link it from onboarding and the API reference, and record the same configuration boundary in the operator guide. Verify the proposed hosted profile and another origin with a disposable TLS fixture. The named production domains in the fixture resolve only inside the test transport. The contract uses the existing `TRUSTED_ORIGIN`, OIDC issuer, browser routes, endpoint authorization, agent enablement, and publication flow. Public activation is outside US-008.

The website and documentation present the contract. The server, frontend, delegated CLI, agent CLI, canonical Skill, local adapter and standalone package are exercised through their current interfaces and retain their ownership and release boundaries. Put the reference in the existing `knowledge/public/reference/` area and HTTPS coverage in the existing `tests/app/` area. The existing browser suite covers wallet sign-in, consent and the mobile QR, device and machine approval views.

## Verification plan

| Criteria | Evidence |
|---|---|
| AC-01 | Built website HTML and Markdown from the root, CLI and Skill onboarding reach the exact contract |
| AC-02–04 | Isolated hosted HTTPS discovery, delegated listing and OIDC code exchange before and after persistence restart |
| AC-05–07 | SIWE origin and existing browser tests, actual delegated CLI and controlled agent enablement |
| AC-08–09 | Hosted ownership fixture and existing application, machine and delegation tests |
| AC-10–11 | Hosted discovery binding checks and independent self-hosted fixture |
| AC-12–13 | Review supported paths before and after, scoped diff and redacted recorded results |
| AC-14–16 | Existing browser transaction suite and an exact hosted CLI authorization trace |

Run focused checks first and `bash scripts/verify.sh` before local QA. Review the complete diff against `scope.json`. Keep hosted verification and production evidence separate.
