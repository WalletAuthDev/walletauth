+++
title = "Get started with WalletAuth"
description = "Check installation availability and verify the WalletAuth Skill locally. List authorized applications in a separate task."
+++

<!-- shared:skill-install -->

[Requirements](#eligibility) · [Install the CLI](#install-cli) · [Install the Skill](#install-skill) · [Check the issuer](#check-the-issuer) · [Choose an identity](#use-your-identity) · [List applications](#list-applications) · [Reuse the identity](#reuse-the-identity)

## Requirements {#eligibility}

You can install and check the software without signing in. For the wallet steps, obtain the exact origin of a trusted, freshly initialized development or test WalletAuth deployment with autonomous access enabled by its operator.

| Requirement | Check |
| --- | --- |
| Linux | `uname -s` prints `Linux` |
| Node.js 22.22.0 or later | `node --version` |
| npm 10 or later | `npm --version` |
| util-linux `flock` with `-w` and `-E` | `flock --help` |
| A writable npm installation prefix with its `bin` directory on `PATH` | `npm prefix --global` |
| A supported agent runtime | Codex, Claude Code or OpenClaw |

Use a private Linux user account with persistent storage. Keep wallet state outside the project and Skill directories. Keep keys, signatures, session cookies, tokens and client secrets out of chats and logs.

## Install the CLI {#install-cli}

### Verify the release {#verify-release}

<!-- verified:start -->
Review the [GitHub release and provenance](@RELEASE_GITHUB@) and [npm package](@RELEASE_NPM@). For installation from a file, download the [release archive](@RELEASE_TARBALL@) and verify its exact bytes in the download directory.

```sh
printf '%s  %s\n' \
  '@RELEASE_SHA256@' \
  'walletauth-cli-@RELEASE_VERSION@.tgz' | sha256sum --check -
```

Continue with a file install only if the output ends in `OK`. Stop if the checksum or version differs.
<!-- verified:end -->

### Install from npm {#install-from-npm}

<!-- verified:start -->
Skip installation if the trusted CLI already matches. For an authorized missing CLI, choose one method.
```sh
npm install --global --ignore-scripts walletauth-cli@@RELEASE_VERSION@
command -v walletauth
```

For a verified local file, replace the npm install command with `npm install --global --ignore-scripts ./walletauth-cli-@RELEASE_VERSION@.tgz`. Use one installation method. Expect `@RELEASE_VERSION@`.

If the prefix is unwritable, stop. An operator can prepare a private prefix and authorize this alternative after checking the path. Keep the same `PATH` in the agent’s environment.

```sh
export PATH="$HOME/.local/bin:$PATH"
npm install --global --prefix "$HOME/.local" --ignore-scripts walletauth-cli@@RELEASE_VERSION@
command -v walletauth
```

Before executing the resolved CLI, verify that its path and package files match the trusted installation. Stop on a mismatch. Otherwise check the version.

```sh
walletauth --version
```
<!-- verified:end -->

## Install the Skill {#install-skill}

<!-- verified:start -->
Run **one** setup command from the project root. For Codex, use the following command.

```sh
walletauth setup skills --agent codex --scope project
```

| Runtime | Project installation | Expected directory |
| --- | --- | --- |
| Codex | Command above | `.agents/skills/walletauth` |
| Claude Code | `walletauth setup skills --agent claude-code --scope project` | `.claude/skills/walletauth` |
| OpenClaw | `walletauth setup skills --agent openclaw --scope project` | `skills/walletauth` |

For installation across your projects, replace `--scope project` with `--scope user` or `--global`. Check the returned `skill_path` for `SKILL.md`, `LICENSE` and `references/workflow.md`. Reopen the project in a fresh agent session and confirm it can find the `walletauth` Skill. Setup creates no wallet and requests no signature.

<!-- verified:end -->

### Check compatibility {#check-compatibility}

<!-- verified:start -->
Clear the inherited origin for this process only. Run after comparing the installed files and versions. Skip this step for a no-write check.

```sh
env -u AGENT_AUTH_ORIGIN walletauth doctor --skill-version @RELEASE_VERSION@
```

Look for these fields in the result. Additional diagnostic fields may appear.

```json
{"status":"success","version":"@RELEASE_VERSION@"}
```
<!-- verified:end -->

## Next task — use an identity

Stop here after installation. Only on a separate request, use a trusted test deployment to list authorized applications. A successful empty list is valid. This example leaves applications unchanged.

## Check the issuer {#check-the-issuer}

The **origin** is the service address supplied by your operator. The **issuer** includes the additional path `/api/auth`. Enter only the origin, without a trailing slash, path, query or fragment. HTTPS is required except for local loopback development. The public documentation site, `walletauth.dev`, is never the origin for this exercise.

<!-- verified:start -->
In Bash, enter the confirmed origin when prompted.

```bash
read -r -p 'Trusted test origin: ' TRUSTED_ORIGIN
walletauth doctor --skill-version @RELEASE_VERSION@ --origin "$TRUSTED_ORIGIN"
```
<!-- verified:end -->

The CLI checks `/api/auth/.well-known/openid-configuration` anonymously. The issuer, token endpoint and revocation endpoint must match the trusted deployment. The server must advertise `urn:walletgate:oauth:grant-type:wallet-session`. If discovery fails, stop here and confirm the deployment with the operator.

## Choose an identity {#use-your-identity}

First check whether the runtime has a wallet.

```sh
walletauth identity
```

**Returning agent.** Compare the public `agent_id`, `address` and `issuer` with the expected profile. Continue with the existing identity when they match. If the wallet is unreadable, the issuer differs or you expected a profile but found none, stop and inspect the protected state location with the operator.

**New agent.** Only when the operator has confirmed an unused runtime and explicitly requested a new identity, initialize it once.

```sh
walletauth init --origin "$TRUSTED_ORIGIN"
walletauth identity
```

The CLI keeps the wallet key locally. The following example uses a fictional host and public address.

```json
{
  "status": "success",
  "agent_id": "0x1111111111111111111111111111111111111111@id.example.test",
  "address": "0x1111111111111111111111111111111111111111",
  "chain_id": 1,
  "issuer": "https://id.example.test/api/auth"
}
```

The `agent_id` is a public WalletAuth label. For a verified user, the OIDC subject (`sub`) is the lowercase Ethereum address. An application registered by this wallet receives its own separate `client_id`.

## List applications {#list-applications}

In the agent session with the Skill installed, send this prompt.

> Use the WalletAuth Skill with my existing test identity. Check the configured issuer and sign in if necessary. List only applications I can read. Return each name and client ID. If access is missing, explain why and stop. Do not create a wallet or change any application.

The Skill checks the selected identity. The CLI signs a Sign-In with Ethereum (SIWE) challenge if needed and requests `clients:read` for `walletauth list`. The service checks the wallet and its permission before returning applications.

| Result | What the agent should report |
| --- | --- |
| Authorized applications | For example, **Demo** · `example-client-id`. Compare with your known test registrations. |
| Successful empty list | “No authorized applications.” This is a valid first result for a new identity. |
| Permission denied | “The issuer denied read access.” Preserve the profile and ask the operator to check `clients:read`. |
| Unavailable issuer | “I could not verify the test issuer.” Stop before signing or switching services. |

## Reuse the identity {#reuse-the-identity}

End the current session when you are finished.

```sh
walletauth logout
```

After a confirmed logout, reopen the agent with the same private state and run `walletauth identity`. Compare the issuer and wallet address with the earlier result. They should match. A new authorized task can start a new session with that wallet.

## Troubleshooting {#troubleshooting}

| Symptom | What to do |
| --- | --- |
| Wrong executable or Skill version | Inspect `command -v walletauth` and the reported `skill_path`. Stop and confirm the reviewed update and affected paths first. |
| Agent cannot find its Skill | Confirm the selected runtime, install scope and all three files. Restart the session from the project root. |
| Discovery or TLS check failed | Check the exact origin, certificate trust and enabled test profile with the operator. Keep certificate verification enabled. |
| Identity differs after restart | Check the Linux account and `$XDG_STATE_HOME/walletgate` or `~/.local/state/walletgate`. Preserve the files. |
| Logout could not be confirmed | Keep recovery state and report that the session may still be active. |

[Home](/) · [More Skill prompts](/skills/) · [CLI reference](/cli/) · [API reference](/api/) · [Published setup guide](https://walletauth.dev/get-started/)
