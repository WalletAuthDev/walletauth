# Verification evidence — US-006-02

Status: PASS

## Context and provenance

- Approved story and acceptance criteria: PR #21 draft at `552acf68c6b6dc523a5cbcff28e2e65c52474d17`, approved in this conversation on 2026-12-07 in Asia/Shanghai.
- Tested implementation: `cfb875091fd39115d8be07d53b8271a8b4963054`.
- Integration base: `6ae5bc45bda3285b53b2e29f79486054f0810198`. Confirmed predecessor acceptance recovered locally at `52a62e1ae00d49d45bdd402ed38a62514a7ad887`.
- Linux, Node.js 22.23.3, npm 10.9.9, util-linux flock 2.37.2. Codex CLI 0.174.0 is available for native local checks.
- The human approved the finished result for story PR publication and required CI. No hosted release, production or publication tests apply to this delivery.

## Migration inventory

Legacy source: `https://github.com/WalletAuthDev/agent-auth.git` at `3f78377f48218bcdce16c91f098b0df607198661`. `git ls-remote --symref` verified HEAD, `main` and `v0.1.0` pointed to that SHA. GitHub listed zero open pull requests. Cloned only for inventory. The canonical checkout builds and verifies without that clone.

| Legacy source | Canonical destination or reason for exclusion |
|---|---|
| `LICENSE` | `distribution/cli/LICENSE` retains the original MIT copyright. |
| `package.json`, `package-lock.json`, `compatibility.json` | Corresponding `distribution/cli/` files. Updated local identity, repository and coordinated versions. Legacy GitHub release and Skills installer pins remain in the legacy repository. |
| `skills/agent-auth/{SKILL.md,LICENSE,references/workflow.md}` | `skills/walletauth/`; adapted executable/installation guidance, with original MIT notice and autonomous instructions. The local adapter references this copy. |
| `src/agent-auth.mjs`, `src/install-skill.mjs` | `distribution/cli/src/{walletauth.mjs,install-skill.mjs}`. Retain CLI delegation, doctor, local reviewed-tarball and explicit skill setup, with offline bundled skill staging. |
| `src/release-source.mjs` | Its reviewed local tarball logic is adapted as `distribution/cli/src/local-tarball.mjs`. Public GitHub download and release selection stay in legacy ownership. |
| `scripts/import-walletgate.mjs` | Reviewed digest and dependency/source checks applied to the local bundle and pack scripts. Vendor import and duplicate skill generation are retired from current local development. |
| `scripts/verify.mjs`, `tests/distribution.test.mjs` | Relevant allowlist, metadata, credential scan, exact local package and digest, isolated offline install, scoped skill setup and tamper cases adapted to `distribution/cli/{scripts,tests}/`. |
| `tests/release-source.test.mjs`, `scripts/release.mjs`, `.github/workflows/{ci,release}.yml` | Retained in the legacy repository. These govern published distribution and its GitHub approval gates. |
| `.gitignore`, `AGENTS.md`, `README.md`, `CHANGELOG.md`, `SECURITY.md` | Legacy repository metadata, historical distribution and publication guidance stay with that repository. Canonical contributor/development instructions are maintained in the existing WalletAuth files. |
| `vendor/walletgate/{agent-cli.mjs,manifest.json,audit-lock.json,third-party.txt,LICENSE,skill/SKILL.md,skill/references/workflow.md}` | Legacy generated bundle, metadata and duplicate skill snapshot are excluded. The canonical build generates a fresh bundle and notices from `cli/`, the lockfile, and `docs/AGENT_CLI_LICENSE.md`. |

## Acceptance matrix

| AC | Observed result |
|---|---|
| 01 | A fresh local clone of the canonical checkout built the tarball with the same SHA-256. An isolated client outside the checkout installed it offline. |
| 02 | Legacy revision, file inventory and exclusions are recorded above. Final HEAD, `main` and `v0.1.0` matched the import pin and GitHub listed zero open legacy pull requests. |
| 03 | Application build, existing structure tests and owner scan passed. The package assembly checked its bundle inputs and the new repository areas are declared in `config/project-structure.json`. |
| 04 | Pack checked the canonical metadata and matching version. Native Codex discovered one enabled `walletauth` skill from the installed package. |
| 05 | Codex also discovered the repository-local adapter from the canonical checkout. Reviewed the adapter link and command mapping. The installed lifecycle fixture initialized the existing identity through `cli/index.ts --agent` and restored it through `walletauth`. The human-delegated and harness regressions passed. |
| 06 | Package tests checked the command reference against help, and installed integration tests invoked the shared deterministic implementation. The tarball included the complete canonical skill and its reference. |
| 07 | Canonical bundle and tarball built twice with identical digest. The bundled manifest identifies the Git revision, tree, dependencies and individual bundle file digests. |
| 08 | npm installed offline with lifecycle scripts disabled and an isolated user-writable prefix, home, empty cache and separate empty npm settings. `walletauth --version`, `--help` and `doctor` passed. No `agent-auth` entry was installed. |
| 09 | Exact 13-file inventory passed with MIT and third-party notices, no runtime dependency declaration, credential-material scan, and no wallet state created on install. The four dependency names and versions matched the legacy verified manifest. Digest substitution and incompatible skill versions were rejected. |
| 10 | The full harness passed lint, types, build, application, browser and installed CLI regressions. The complete diff kept server policy, browser code and protocol inputs intact. |
| 11 | The installed lifecycle preserved the original identity and issuer, and the installed protection tests covered alternate issuer/profile, lost established key and protected state failures. |
| 12 | Native Codex routed installed commands through its workspace-write tool. On the local in-memory test issuer the selected fixture restored identity, authenticated through SIWE, obtained an owner token and authorized IAT, created, listed and read its client, denied the peer wallet's read, and returned the original identity in a new CLI process. |
| 13 | Contributor instructions and the existing shaping and delivery skills require impact assessment. The plan and validated scope manifest cover the complete branch diff. |
| 14 | The mandatory full verification included packing, offline installation, three package checks and the installed CLI regressions. Logs and unexercised distribution requirements are recorded below. |
| 15 | The development guide sets ownership cutover at the human merge and documents source-only rollback. The legacy source remained available at the pin. |
| 16 | Complete diff review and the protected-path diff checked the Vision, Product Contract, workflow, server, frontend and dependency inputs. US-006-01 received only its delayed acceptance record, with historical approvals and evidence preserved. No release, deployment or repository ownership change took place. |

## Verification

- Baseline on the unmodified PR #21 head. `node scripts/check-lockfile.mjs`, `npm ci --no-audit --no-fund` (332 packages), and `bash scripts/verify.sh` all exited 0. The baseline passed 43 harness tests, 41 structure tests, 379 application tests and 91 Playwright browser tests, plus dependency, lint, typecheck and build checks. Log `/tmp/walletauth-us00602-baseline.log`.
- First scoped full run stopped in structure checking because the packaging and skill areas were undeclared. Declared those areas and reran without changing the check. The first native run rejected a test state root whose parent contained a package report named `package.json`; renamed the report. A Codex startup warning then mixed with a negative fixture's structured stderr; isolated App Server logs from the CLI protocol and reran. The installed storage checks were preserved.
- Scoped full `bash scripts/verify.sh` at `cfb875091fd39115d8be07d53b8271a8b4963054`, with `STRUCTURE_SCOPE_BASE=6ae5bc45bda3285b53b2e29f79486054f0810198`, `STRUCTURE_SCOPE_HEAD` set to the tested commit, and `STRUCTURE_SCOPE_FILE=work/US-006-02/scope.json`, exited 0. It passed 43 harness, 41 structure, 379 application, 91 browser, three package and 14 installed CLI tests, and the complete scope, dependency, lint, typecheck and build checks. Log `/tmp/walletauth-us00602-final-cfb8750.log`.
- `git clone --no-local --single-branch --branch codex/us-006-02-unified-development`, `node scripts/check-lockfile.mjs`, `npm ci --no-audit --no-fund`, `node distribution/cli/scripts/pack.mjs <destination>`, and `sha256sum` checks exited 0. Clean clone: `/tmp/walletauth-us00602-clean.Lwe4BP/checkout`. Artifact: `/tmp/walletauth-us00602-clean.Lwe4BP/walletauthdev-walletauth-0.1.0.tgz`. SHA-256 `e97c28ed2e7770bade56217879a2233f4178691b11965bf698034dda16f3cce9`, source tree `7bf81f98c9d74289d9a062fac4f92cc9ad2603eb`. The bundled MIT dependencies were `@noble/curves@1.9.1`, `@noble/hashes@1.8.0`, `viem@2.57.15` and `zod@4.6.7`.
- Native check used the same artifact digest in a separate sandbox workspace, a user-writable offline npm prefix, and `walletauth setup skills --agent codex --scope project`. With `WALLETAUTH_CODEX_WORKSPACE`, `WALLETAUTH_CODEX_HOME` and `WALLETAUTH_CODEX_EXECUTABLE` pointing to the isolated fixture files, `distribution/cli/tests/codex-workflow.py doctor --skill-version 0.1.0` and `AGENT_AUTH_TEST_EXECUTABLE="$PWD/distribution/cli/tests/codex-workflow.py" npm test -- tests/app/agent-distribution.test.ts -t 'runs the bundled commands'` exited 0. The native filter selected the lifecycle test. The full harness ran all five distribution tests among its 14 installed regressions. Log `/tmp/walletauth-us00602-codex-final.log`.

- A second native `doctor` run with the canonical checkout as `WALLETAUTH_CODEX_WORKSPACE` confirmed the repository-local adapter is discoverable. Log `/tmp/walletauth-us00602-codex-adapter.log`. In the disposable clone, a deliberate uncommitted skill edit made the build exit 1 before creating a tarball. Restored the clone after the negative check.

## Review

A fresh read-through compared the complete branch diff against the approvals and declared scope. It checked the package input and output boundaries, installed versus local CLI delegation, compatibility and tamper paths, MIT notices, the recovered US-006-01 acceptance, and the unchanged product policy, server, frontend and release workflow inputs. The scope check and `git diff --check` passed. The structure scan retained the same five recorded legacy relationships and reported zero new errors or stale entries.

## Known limitations

Local QA covers the Linux candidate and the Codex lifecycle. Local skill installation layout was exercised for Codex, Claude Code and OpenClaw. Model execution on Claude Code and OpenClaw, release attestations, public downloads and publication checks remain distribution work governed by US-006-01. Hosted story CI results are recorded on the implementation PR.

## Human acceptance

In this conversation, the human approved the finished US-006-02 result at `f083eac470ba38f9f9b0dc41d78cd18c605bb2d3` for story PR publication and required CI. Human merge after required CI remains the business acceptance decision under PROCESS.

[Implementation PR #22](https://github.com/WalletAuthDev/walletauth/pull/22) was merged by `WalletAuthDev` (GitHub user ID `287687015`) at `2026-12-07T14:31:43Z`, or `2026-12-07T22:31:43+08:00` in Asia/Shanghai. The merge commit is `4889c28ce0c9eed72c4441c9d0cf7ae1942c1106` on `main`, and the reviewed PR head is `b4fdc627e6b3cee231c4a42137fc0590e5a78877`.

GitHub reports that [Harness and product verification](https://github.com/WalletAuthDev/walletauth/actions/runs/47840455397/job/146702417370) and [PR path scope](https://github.com/WalletAuthDev/walletauth/actions/runs/47840455397/job/146702417863) succeeded on that head in [pull request workflow run 47840455397](https://github.com/WalletAuthDev/walletauth/actions/runs/47840455397).
