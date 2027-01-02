# Verification evidence — US-009-01

Status: PASS

This result covers the required hosted checks on the merged revision. Local verification was blocked and AC-05 remains unresolved. On 2027-01-02, gh api repos/WalletAuthDev/walletauth still returned the starter description, null homepage and empty topics.

## Context and provenance

The implementation is `0e97ad8` on `docs/us-009-01-github-discovery`, based on `ce40d7c`. The original 23 stories passed the baseline harness and had recorded acceptance. The operator authorized this PR. The GitHub integration cannot administer repository metadata.

## Acceptance matrix

| Criterion | Check | Result |
| --- | --- | --- |
| AC-01 | Compare the opening, restart scenario and four capability rows with the vision and agent contract. | Pass. Identity persists separately from a session. Scope and ownership constrain operations. |
| AC-02 | Exercise the packaged CLI with a new isolated test issuer, then reuse the identity. Check the README prompt against Get Started. | Pass. The list was empty and the public identity matched after logout. The prompt was reviewed manually. |
| AC-03 | Compare the four integration paths with the API guide and canonical Skill. | Pass. The documentation host is separate from the issuer. No credential values appear in the examples. |
| AC-04 | Resolve tracked paths and heading anchors, fetch the five public guides and both LLM indexes, and compare the CLI and Skill version. | Pass. All 18 distinct repository targets and seven public links resolved. Both versions were 0.1.4. |
| AC-05 | Update and read back GitHub repository metadata. | Blocked. Both the repository PATCH and topics PUT returned HTTP 403. A fresh GET showed the old description, no homepage and no topics. See [desired values](plan.md#github-about). |

## Verification

- Node 24.22.3, npm 11.19.1 and Linux. After moving npm's cache to writable temporary storage, `npm ci --no-audit --no-fund` succeeded. `npm run build` passed.
- For the CLI check, pack with `node distribution/cli/scripts/pack.mjs OUTPUT_DIR`, install the resulting tarball in a temporary prefix with scripts disabled and follow [the agent setup](../../docs/DEVELOPMENT.md#autonomous-agent-identity) using a fresh database, private state and loopback origin. Run the README commands, then `walletauth logout` and compare `walletauth identity` with the original. An overlapping run lost its endpoint during discovery. A separate run on port 32951 passed with exit 0.
- `bash scripts/verify.sh` exited 1. All 48 harness and 41 structure tests passed, as did lint and type checking. Of 384 application tests, 382 passed. The session duration in tests/app/agent.test.ts was one millisecond short. The refusal case in tests/app/database.test.ts exceeded five seconds.
- The full rerun reproduced the database timeout. The Playwright download returned 403, including on retry. Local browser checks were configured to use installed Chromium 156 if reached. No test or threshold was changed.

## Review

Reviewed the diff against main and compared the CLI examples with the installed package, command reference and Skill. Checked the shell examples with `bash -n`. Run `git diff --check origin/main HEAD`, `python3 scripts/check_harness.py` and `python3 scripts/check_scope.py --base origin/main --head HEAD --discover-scope` on the final branch.

## Known limitations

The repository settings need an administrator. Verify the live fields with `gh api repos/WalletAuthDev/walletauth --jq '{description,homepage,topics}'`. Required full verification remains outstanding. No issuer deployment or production use is implied.

## Human acceptance

Recovered from [PR #46](https://github.com/WalletAuthDev/walletauth/pull/46). WalletAuthDev merged head 3822965aed6d827c5e223d9ee1e694fee9a8e465 at 2027-01-02T03:23:39Z as c838ebebbc318a873c78d3d716110acc1d3e2cb2. [Harness and product verification](https://github.com/WalletAuthDev/walletauth/actions/runs/53239532110/job/164871287438) and [PR path scope](https://github.com/WalletAuthDev/walletauth/actions/runs/53239532110/job/164871287801) succeeded. Earlier local limitations remain documented above.
