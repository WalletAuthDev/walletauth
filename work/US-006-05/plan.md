# Delivery plan — US-006-05

WalletAuthDev approved [US-006-05](../../backlog/US-006-05.md) as READY in chat on 2026-12-12 (Asia/Shanghai). The branch `deliver/us-006-05-coordinated-release` is based on upstream main at `1d7c7a42488f9ce097e9a4ade888315b4a72d37c` and carries the accepted [US-006-04 follow-up evidence](../US-006-04/evidence.md).

## Scope and placement

- Keep workflow ownership in the existing `distribution/cli/downstream/` area and coverage in `distribution/cli/tests/`. The synchronization manifest already maps the template to the CLI repository. Use `coordinated-release` for the coordinated GitHub publication job and require protected CLI `main`. The manual publisher retains `release`.
- Update the maintainer runbook to test the CLI and embedded Skill from the staged tarball before the human approves it with npm 2FA.
- No server, frontend, deterministic CLI, canonical Skill, local adapter, website, or standalone packaging changes are needed. The staged and published tarball still uses the existing CLI and Skill package format. The exact files are declared in [scope.json](scope.json).

## Acceptance verification

| Criteria | Verification |
| --- | --- |
| AC-01 | Existing release synchronization fixtures and hosted evidence confirm the reviewed upstream merge, checked downstream PR, and stable-bump staging path. |
| AC-02 | Review the runbook against the npm CLI, staging receipt, and embedded Skill paths. |
| AC-03, AC-04 | Test the protected workflow guard and legacy environment binding, verify the hosted environment settings, and exercise the existing pending and verified package cases. |
| AC-05 | Run the existing Skill promotion and ruleset tests, and verify the live Skills requirements. |
| AC-06 | Run the existing provenance, hash, release-draft, and catalog idempotency fixtures. |

The local baseline passed the harness and 17 reconciliation/synchronization tests. Run the full `bash scripts/verify.sh`, workflow lint, and exact diff scope check before local QA. Verify publication on the next reviewed version bump after the workflow merges.
