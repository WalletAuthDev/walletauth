<!-- verified:start -->
> Install the WalletAuth Skill for this project using the verified release at https://walletauth.dev/get-started/. If the matching CLI is missing, install it for my user account. Preserve local changes. Verify that this agent can find the Skill and run the matching CLI. Tell me what changed, then stop before contacting an issuer, creating a wallet or signing in.

Use [walletauth-cli@@RELEASE_VERSION@](@RELEASE_NPM@) with [Skill @RELEASE_VERSION@](/skills/walletauth/@RELEASE_VERSION@/SKILL.md). Check the [release provenance](@RELEASE_GITHUB@) and [archive](@RELEASE_TARBALL@) against the independently reviewed SHA-256 `@RELEASE_SHA256@`. Stop on any discrepancy.

**What will change?** The host installs one Skill and reuses a matching trusted CLI. This prompt authorizes a missing CLI for your Linux account. Other projects may use that executable. The local diagnostic can create private runtime directories and a lock. Setup ends before issuer discovery, wallet access or sign-in.
<!-- verified:end -->

<!-- release:unavailable -->

If the release is unavailable or withdrawn, stop installation and wait for a verified recommendation.

**Check only**

> Check whether WalletAuth is installed here. Do not change anything. Report the selected Skill path, both versions and any checks you could not perform.

For a check or a recheck after refresh, inspect host selection, provenance and files. Run only the trusted `walletauth --version` in the target runtime. Skip npm, setup, repair and doctor. Report the skipped diagnostic. Never request an issuer, wallet or credentials for setup.

<!-- verified:start -->
**Before writing**

1. Use trusted host context to select one agent and its active project or workspace. “Here” means project scope. For all projects, choose user scope for the requested host only. With a clear target and permission, proceed without further questions. Confirm ambiguous choices using the [installation questions](/skills/#installation-questions). Preserve mandatory approval dialogs separately. Stop on cancellation or an unsupported runtime.
2. Check Linux, Node.js ≥22.22.0 and util-linux `flock` with `-w` and `-E`. For npm installation also check npm ≥10 and a writable user prefix with its bin on the runtime PATH. Report the failed requirement and have the operator correct it. Never use sudo, edit profiles or upgrade unrelated tools.
3. Inspect the exact destination and competing copies before installing anything. Check writable parents and preserve symlinks, custom files, unknown entries, `.walletauth-installing` and `.walletauth-previous`. Stop on conflicts. For different trusted versions, show both versions and paths and request update permission before any change. Only replace a verified managed copy within that approval. Never silently downgrade.
4. Resolve `command -v walletauth` inside the agent. Before executing, compare its real path, package name, version and package bytes with the reviewed release. Reject untrusted paths or mismatched bytes. Reuse a match. For an authorized missing CLI only, use the [pinned install](/get-started/#install-from-npm) from trusted npm or the verified local archive. Resolve and verify again before running `walletauth --version`. Require exactly `@RELEASE_VERSION@`. Never substitute another package or use latest.

**Choose one target**

| Host | Project or workspace | User | Confirm selection in the active session |
| --- | --- | --- | --- |
| Codex | `.agents/skills/walletauth` | `~/.agents/skills/walletauth` | Check the path in `/skills` or the host list and select `$walletauth`. |
| Claude Code | `.claude/skills/walletauth` | `~/.claude/skills/walletauth` | Verify the project can select `/walletauth` from this path. |
| OpenClaw | `skills/walletauth` | `~/.openclaw/skills/walletauth` | In the correct profile inspect `openclaw skills info walletauth` and run `openclaw skills check --agent ID` for the selected agent. Check the CLI inside its sandbox. |

An absolute `OPENCLAW_STATE_DIR` replaces `~/.openclaw` for user scope. Reject a relative override. Confirm shared gateway reach first. Project scope does not isolate wallet state.

**Verify and stop**

Pass validated values as separate arguments. Run one [Skill setup command](/get-started/#install-skill) from the resolved root. Require success and the expected `runtime`, `scope`, `skill_path` and `version`. Compare `SKILL.md`, `LICENSE` and `references/workflow.md` byte for byte with the reviewed package. Read `metadata.version` from the actual Skill. Require it and the executable version each to equal `@RELEASE_VERSION@`. Then run the [local check](/get-started/#check-compatibility) and verify host selection above.

Report host, scope, destination, CLI and Skill versions, changes to each (installed, reused or updated), compatibility, visibility and next action. Record only safe actions and results. Omit environment dumps, protected contents and credentials. If npm succeeded but setup failed, say both and resume at setup after correcting the cause. A disabled or shadowed Skill or missing sandbox PATH blocks readiness. Identify the conflict and ask the operator to enable the intended copy or fix PATH. For stale discovery report **Installed, pending host verification**. Refresh the session and check again without reinstalling. Only report ready when the intended copy is selectable and the matching CLI works there.
<!-- verified:end -->
