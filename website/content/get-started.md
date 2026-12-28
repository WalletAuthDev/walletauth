+++
title = "Get Started"
description = "Install the verified WalletAuth CLI and matching Skill, then list authorized applications on a test issuer."
+++

Install the CLI and Skill, then use an existing or newly authorized test identity to list applications. A successful list may be empty.

1. [Check eligibility](#eligibility)
2. [Verify the release](#verify-release)
3. [Install the CLI](#install-cli)
4. [Install the Skill](#install-skill)
5. [Check compatibility](#check-compatibility)
6. [Use your identity](#use-your-identity)
7. [List applications](#list-applications)

## Check eligibility {#eligibility}

Use Linux, Node.js 22.22.0 or later, npm 10 or later for npm installation, and util-linux `flock`. Use a writable npm install location on `PATH`. Supported agent runtimes are Codex, Claude Code and OpenClaw. Check `node --version`, `npm --version`, `flock --version` and `npm prefix --global` first.

<!-- shared:issuer-availability -->

Installation and software diagnostics can proceed without an issuer. Before any wallet action, get the exact trusted origin of an explicitly enabled local or test deployment from its operator. It uses HTTPS, or HTTP on loopback for development. A test issuer advertises the agent wallet-session grant under `<origin>/api/auth/.well-known/openid-configuration`. Stop if discovery, TLS trust, endpoint binding or eligibility fails. Use the origin you confirmed even if another issuer is available.

## Verify the release {#verify-release}

<!-- verified:start -->
Use `walletauth-cli` version `@RELEASE_VERSION@` and the matching WalletAuth Skill. The executable is `walletauth`. Check the reviewed release and compare the downloaded tarball hash with SHA-256 `@RELEASE_SHA256@` before installing a file.

```sh
sha256sum walletauth-cli-@RELEASE_VERSION@.tgz
```

The [approved GitHub release](@RELEASE_GITHUB@) provides checksums, the candidate, SBOM and provenance. The [npm version](@RELEASE_NPM@), [exact tarball](@RELEASE_TARBALL@) and [complete pinned Skill](/skills/walletauth/@RELEASE_VERSION@/SKILL.md) refer to this same release. Check the installed CLI version before wallet use.
<!-- verified:end -->
<!-- release:unavailable -->

## Install the CLI {#install-cli}

<!-- verified:start -->
```sh
npm install --global --ignore-scripts walletauth-cli@@RELEASE_VERSION@
walletauth --version
```

Expect `@RELEASE_VERSION@`. If npm’s global prefix is unwritable, use `npm install --global --prefix "$USER_CLI_PREFIX" --ignore-scripts walletauth-cli@@RELEASE_VERSION@` with an absolute path you own, then add its `bin` directory to `PATH`. If the executable is missing or the version differs, check `command -v walletauth` and the selected prefix before continuing.
<!-- verified:end -->

## Install the Skill {#install-skill}

<!-- shared:skill-install -->

## Check compatibility {#check-compatibility}

<!-- verified:start -->
```sh
walletauth doctor --skill-version @RELEASE_VERSION@
```

A compatible installation returns JSON with `status` set to `success` and `version` set to `@RELEASE_VERSION@`. With a confirmed local or test origin, add `--origin "$TRUSTED_ORIGIN"` to check issuer eligibility anonymously. A mismatch exits nonzero. Stop before using any wallet and install the reviewed matching version. If the test profile is disabled or the origin fails discovery, ask the operator to confirm the intended deployment. Preserve the existing profile.
<!-- verified:end -->

## Use your identity {#use-your-identity}

**Returning user.** Run `walletauth identity` and compare its public `agent_id` and `issuer` with your expected profile. It inspects the existing runtime. Reopen another agent session with the same protected state and repeat `walletauth identity` to confirm reuse. The displayed `agent_id` is a public project identifier. A verified user’s canonical OIDC `sub` is the lowercase Ethereum address.

**New identity.** Only when the operator explicitly requests creation, confirm and set `TRUSTED_ORIGIN` to the enabled test service and run:

```sh
walletauth init --origin "$TRUSTED_ORIGIN"
```

`init` protects the wallet state on disk and returns public identity metadata. It refuses to switch an existing runtime to a different issuer. Keep protected state outside the project and Skill directories. A failed check does not authorize replacing it.

## List applications {#list-applications}

In your agent session, invoke the WalletAuth Skill and ask:

> Use the WalletAuth Skill with my existing test identity. Sign in to its configured issuer if needed, then list the applications I can read. Return only their names and client IDs. If the issuer or permission is missing, explain what I need. Do not create or change anything.

The Skill uses `walletauth login` when needed and runs `walletauth list` with the caller’s read authority. The profile’s issuer and owner must match the task. Compare the names and client IDs with the expected test applications.

| Outcome | Agent response |
| --- | --- |
| Authorized applications | `Example application · example-client-id` |
| Successful empty result | `No authorized applications` |
| Issuer or access denied | Report the missing origin, eligibility or `clients:read` authority. Stop without listing or making changes. |

Run `walletauth logout` to end the current session. Use `walletauth identity` in a later session to confirm the same identity, then sign in again if needed. If logout fails, report it and keep the protected state for recovery.
