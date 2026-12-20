# Delivery plan — US-006-07

WalletAuthDev approved `backlog/US-006-07.md` and AC-01 through AC-30 as READY in this session on 2026-12-20. Branch `deliver/us-006-07-walletauth-website` starts at `b4351ab` over upstream `bb25222` and carries the recorded US-006-06 acceptance.

`knowledge/` holds portable Markdown. `knowledge/public/` is the Hugo content mount and the issuer restriction comes from the first paragraph of the canonical Skill workflow. Released sites use the same paragraph from the verified mirror. This leaves the release packaging and adapters unchanged. `website/` owns the five-section navigation, the pinned Hextra theme, output and verification. The existing CLI installer and Skill keep their public file names. Server, product frontend, CLI behavior, local adapter and credential policy retain their existing owners and contracts. Verification exercises those contracts through their existing fixtures.

Use the existing coordinated release evidence to select compatible Skill bytes. Preserve pinned public bytes in retained snapshots, verify their exact inventory, and require deployment infrastructure compatible with the new artifacts before enabling publication. The existing site remains live during engineering. Production authorization and checks are recorded separately.

| Acceptance criteria | Planned evidence |
|---|---|
| AC-01–04 | Semantic content and navigation check plus Chromium viewport, keyboard, local search, color scheme and clipboard checks |
| AC-05–06 | Task schema and verified release routes, isolated Skill and CLI install/diagnostics fixtures |
| AC-07–10 | Shared source and packaging check, rendered parity, discovery indexes, canonicals and crawler policy |
| AC-11–13 | API contract selection, two-build digest comparison, component interface and negative fixtures |
| AC-14–18 | Official catalog and complete mirrored inventory, compatible consumer and version transition tests |
| AC-19–23 | Controlled issuer/application-owner checks, published guidance review and synthetic secret scanning |
| AC-24–26 | Preferred destination answers, synonyms, link review and documentation-only rebuild |
| AC-27–30 | Verified source and release state fixtures, workflow gates, reconciliation and rollback simulation |

Run `bash scripts/verify.sh` and check the complete diff against `scope.json` before local QA. Preserve the existing source-to-Pages workflow and approvals.

The CI harness test follows the new explicit publication policy value and checks the destination infrastructure gate. The previously approved gate remains covered in the retained production workflow until the authorized rollout.

## Follow-up to restore automatic publication

WalletAuthDev directed that reviewed upstream merges publish under the existing P2-v1 standing policy without an additional activation. Keep the installed Pages workflow byte-identical to the reviewed P2-v1 bootstrap. The source publish workflow will commit the validated snapshot and exactly three canonical verifier scripts together. The existing App can push these paths with Contents write. The internal snapshot schema identifies the new file format and preserves validation of existing P2-v1 snapshots.

Scope is limited to website publication orchestration, manifest validation, documentation, focused regression tests and the prior acceptance record. No product UI, server, CLI behavior, package or catalog change is required. Verify the first upgrade against the current Pages checkout locally, repeated no-op reconciliation and the protected credential gate.

## Production verifier correction

PR #40 was merged and automatically transferred the website to Pages. The Pages job failed during post-deployment verification. Use `website/scripts/production.py` upstream to classify MIME types from the resource filename. Cover the current and pinned Skill license paths and preserve content-type and digest enforcement. Scope is the verifier, its test, and delivery evidence.
