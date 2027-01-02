+++
title = "WalletAuth CLI reference"
description = "WalletAuth standalone commands, options, permissions, outputs and human-delegated repository commands."
+++

Use `walletauth` on Linux to give an agent a persistent Ethereum wallet identity, sign in with that wallet and manage its authorized OAuth applications. For a human-owned wallet, the repository CLI waits for the owner’s approval.

> **Availability**
> Autonomous management requires a freshly initialized development or test deployment with the agent profile explicitly enabled. Use the matching CLI and Skill release. Commands on this page target `@RELEASE_VERSION@`.

## Command index {#command-index}

| Purpose | Installed CLI | Reviewed repository checkout |
| --- | --- | --- |
| Prepare | [Install or run](#install) · [help and version](#help-and-version) · [doctor](#doctor) · [setup and setup skills](#setup) | [Repository help](#delegated-help) |
| [Identity](#identity) | [identity](#inspect-identity) · [init](#init) | [Agent mode](#agent-mode) |
| [Authentication](#authentication) | [login](#login) · [logout](#logout) | [Delegated login](#delegated-login) · [device or SSH](#device-and-ssh) · [delegated logout](#delegated-logout) |
| [Authorization](#authorization) | [token](#token) · [iat](#iat) | [Delegated IAT](#delegated-iat) |
| [Application Management](#application-management) | [request-id](#request-id) · [create](#create) · [list](#list-applications) · [get](#get) · [update](#update) · [delete](#delete) | [Delegated commands](#delegated-applications) · [machine options](#machine-options) |

[Output and protected state](#conventions) · [Recovery and exit codes](#recovery-and-exit-codes)

## Install or run {#install}

Use Linux, Node.js 22.22.0 or newer, npm 10 or newer for installation and util-linux `flock` with `-w` and `-E`. Keep TLS verification enabled. Choose one of four methods.

<!-- verified:start -->
| Method | Command |
| --- | --- |
| Pinned npm install | `npm install --global --ignore-scripts walletauth-cli@@RELEASE_VERSION@` |
| On demand | `npx --yes --package walletauth-cli@@RELEASE_VERSION@ walletauth --version` |
| GitHub release URL | `npm install --global --ignore-scripts "@RELEASE_TARBALL@"` |
| Verified local archive | `npm install --global --ignore-scripts ./walletauth-cli-@RELEASE_VERSION@.tgz` |

For on-demand use, replace `--version` with the desired command. For a private npm location, add `--prefix "$HOME/.local"` to the global install and put `$HOME/.local/bin` on the agent’s `PATH`.

Check the [published release](@RELEASE_GITHUB@) and its provenance. Before an archive installation, download [the exact tarball](@RELEASE_TARBALL@) and compare its SHA-256. Installing the verified local copy ensures npm uses the bytes you checked.

```sh
sha256sum walletauth-cli-@RELEASE_VERSION@.tgz
```

Expected digest is `@RELEASE_SHA256@`. Stop on any discrepancy. After installation, verify `walletauth --version` prints `@RELEASE_VERSION@`.
<!-- verified:end -->

<!-- release:unavailable -->

### Help and version {#help-and-version}

```sh
walletauth help
walletauth --help
walletauth version
walletauth --version
```

Running `walletauth` alone also prints help. These commands need no options, wallet or issuer. If the binary is missing or the version differs, check `command -v walletauth` and the npm prefix.

### Doctor {#doctor}

`walletauth doctor [--skill-version VERSION] [--origin ORIGIN]` checks the runtime and packaged files. Pass the Skill version to verify compatibility. Add an origin for anonymous provider discovery. No wallet or grant is required. Doctor can inherit `AGENT_AUTH_ORIGIN` and create private directories and a lock. Skip it for a no-write check. For installation, verify the actual Skill metadata and files first, then clear the origin for this process.

<!-- verified:start -->
```sh
env -u AGENT_AUTH_ORIGIN walletauth doctor --skill-version @RELEASE_VERSION@
```

Only for a separate issuer check after confirming the origin, run

```sh
walletauth doctor --skill-version @RELEASE_VERSION@ --origin "$TRUSTED_ORIGIN"
```
<!-- verified:end -->

Set `TRUSTED_ORIGIN` to the operator-confirmed HTTPS origin without a path or trailing slash. Only loopback development may use HTTP. The expected issuer is the origin followed by `/api/auth`. Check the exact token and revocation endpoints and the advertised wallet-session grant.

<!-- verified:start -->
Success includes `{"status":"success","version":"@RELEASE_VERSION@"}`. Exit 2 means the wrapper could not complete the check. Verify the release pair, certificate trust, endpoint bindings and test profile before signing.
<!-- verified:end -->

### Setup and setup skills {#setup}

| Syntax | Effect |
| --- | --- |
| `walletauth setup --agent TARGET --scope SCOPE` | Installs or verifies the CLI and installs the complete Skill. |
| `walletauth setup skills --agent TARGET --scope SCOPE` | Installs the Skill using the current CLI. Add `--install-cli` to include CLI installation. |

<!-- verified:start -->
Select one target and scope. Run a project installation from the project root.

```sh
walletauth setup skills --agent codex --scope project
```

| Target | Project path | User installation |
| --- | --- | --- |
| `codex` | `.agents/skills/walletauth` | `walletauth setup skills --agent codex --scope user` |
| `claude-code` | `.claude/skills/walletauth` | `walletauth setup skills --agent claude-code --global` |
| `openclaw` | `skills/walletauth` | `walletauth setup skills --agent openclaw --global` |

`--global` selects user scope and conflicts with project scope. For installation from a reviewed archive, supply `--tarball` and `--sha256` together in a mode that installs the CLI. The archive must be a regular file no larger than 8 MiB.

```sh
walletauth setup --agent codex --scope project \
  --tarball ./walletauth-cli-@RELEASE_VERSION@.tgz \
  --sha256 @RELEASE_SHA256@
```
<!-- verified:end -->

`--global` is an alias for `--scope user`. The result field `cli_changed` covers only this setup invocation. Report any earlier npm installation separately. Check `runtime`, `scope`, `skill_path`, `skill_changed` and `cli_changed`. Confirm `SKILL.md`, `LICENSE` and `references/workflow.md` exist at the returned path. Reopen the agent session. Setup never initializes a wallet. On exit 2, inspect the selected target, permissions, archive and any existing modified Skill. Preserve unrelated files.

### Repository help {#delegated-help}

From a reviewed [WalletAuth checkout](https://github.com/WalletAuthDev/walletauth) on Linux, install locked dependencies once and inspect the local interface.

```sh
npm ci
npm run cli -- help
```

Help prints the local command list without signing in. The prefix `npm run cli --` selects the repository CLI. Its default mode is human delegation. Its explicit `--agent` mode uses a wallet owned by the agent.

## Output and protected state {#conventions}

The installed CLI reports successful operations on stdout as JSON with `status` set to `success`. Help and version are plain text. On errors, inspect stderr, the exit code and any `error`, `status` or `code` fields. Examples show public fields or shortened results.

- Store state under `$XDG_STATE_HOME/walletgate` or, by default, `~/.local/state/walletgate`. Keep the directory outside source trees, Skill folders and installed tools. Use private directories (`0700`) and files (`0600`).
- The agent runtime binds one wallet to one issuer. It serializes access with `flock`. A delegated profile stores separate credentials. The legacy name `walletgate` in storage and protocol identifiers is intentional.
- Keep wallet keys, signatures, cookies, tokens and client secrets out of shell arguments, chats and logs. Give an authorized application process only the protected path it needs.
- In examples, `example-client-id` and `https://example.test/callback` are fictional. Use an exact ID from an authorized read and the full registered redirect set for real work. Each write is a separate example requiring approval.

## Identity {#identity}

### Inspect identity {#inspect-identity}

```sh
walletauth identity
```

No arguments or network calls. Reads public fields from the existing runtime, including `agent_id`, `issuer`, `address` and `chain_id`. The agent label has the form `address@host`. The verified user’s OpenID Connect subject is the lowercase Ethereum address. The application client ID is separate.

If the wallet is missing or unreadable, check the Linux user, private state path and permissions. An unexpected identity requires operator review.

### Init {#init}

```sh
walletauth init --origin "$TRUSTED_ORIGIN"
```

Run only for an explicitly requested new identity after checking the origin. An installed runtime may alternatively read `AGENT_AUTH_ORIGIN` when `--origin` is omitted. The explicit flag wins.

Initialization verifies the service and creates a protected local wallet if none exists. It returns public identity fields. Running it against the same valid profile reuses that wallet. A different issuer or damaged state stops initialization. Preserve the files and resolve the conflict.

### Repository agent mode {#agent-mode}

```sh
npm run cli -- identity --agent
```

For an authorized new development runtime, use `npm run cli -- init --agent --origin "$TRUSTED_ORIGIN"`. Add `--agent` to the corresponding repository operation, for example `npm run cli -- list --agent`. Do not combine agent mode with delegated profile, state directory, device, SSH, label or browser flags. The repository mode lacks the standalone release’s `doctor`, `setup` and version checks.

## Authentication {#authentication}

### Login {#login}

```sh
walletauth login
```

No arguments. The CLI obtains a Sign-In with Ethereum (SIWE) challenge, checks the wallet and service, signs locally and protects the session. Success includes the public identity and `session_expires_at`. On failed discovery or proof, stop and check the issuer. Subsequent authorized commands can reuse the session or sign in when needed.

### Logout {#logout}

```sh
walletauth logout
```

No arguments. Ends the agent session and clears its local session credentials on success. Expect `{"logged_out":true,"status":"success"}`. The wallet remains available. Preserve recovery state and report an unconfirmed logout if revocation fails.

### Delegated login {#delegated-login}

```sh
npm run cli -- login --origin "$TRUSTED_ORIGIN" --label "Review Demo" --no-open --profile demo
```

The owner signs in with a wallet, reviews the request and selects the permitted actions on each application. Registration is a separate choice. Wait for the callback. Success identifies `owner`, `authorization_id`, `permissions` and `registration`. A successful replacement invalidates the prior grant for that profile. If the user denies the request or it expires, stop.

| Option | Meaning |
| --- | --- |
| `--origin ORIGIN` | Required for login. Choose a different profile for a different service. |
| `--label LABEL` | Human-readable request label, 1–80 characters. Default is `CLI`. |
| `--no-open` | Print the authorization URL and wait on the loopback listener. Default behavior opens a browser. |
| `--profile NAME` | All delegated commands. Defaults to `default`. Use 1–64 letters, digits, underscores or hyphens. |
| `--state-dir ABSOLUTE_PATH` | All delegated commands. Overrides the private state directory. Use the same selection throughout a task. |

### Device or SSH {#device-and-ssh}

For a remote terminal, choose **one** login method.

```sh
npm run cli -- login --device --origin "$TRUSTED_ORIGIN" --profile remote
```

Give the owner the verification URL and public code. The owner checks the code on `/device` and approves the exact permissions and continued access. The CLI keeps the device code private and polls at the service’s interval. Ctrl+C stops local polling. Start a new authorized login if redemption succeeded but its response was lost.

```sh
npm run cli -- login --origin "$TRUSTED_ORIGIN" --no-open --ssh-host "$SSH_HOST" --profile remote
```

For SSH, use the confirmed remote host. Establish the printed `ssh_forward` command on the browser machine before opening the approval URL. The callback must reach the initiating CLI. `--device` and `--ssh-host` are mutually exclusive. Both flows use the same profile and grant rules.

### Delegated logout {#delegated-logout}

```sh
npm run cli -- logout --profile demo
```

Revokes the profile’s grant. Expect `logged_out` set to `true`. Exit 4 means revocation remains incomplete. Keep protected credentials for retry or use the verified owner’s `/#authorizations` view on the service.

## Authorization {#authorization}

### Token {#token}

```sh
walletauth token --scope clients:read
```

Explicitly request an owner token by repeating `--scope` once per distinct permission. Choose only approved scopes. The result gives `scope` and `expires_at`. Token bytes remain private. On denial, stop and identify the missing permission.

| Scope | Allowed purpose within the owner’s applications |
| --- | --- |
| `clients:read` | List or inspect applications. |
| `clients:register` | Prepare an authorized registration. |
| `clients:update` | Change an existing name and redirect set. |
| `clients:delete` | Permanently remove a confirmed target when deletion is enabled. |

Ordinary application commands request their own required scope. An explicit `token` command is optional. Only `update` and `delete` accept an extra `--scope clients:read` for authorized verification of an uncertain write.

### IAT {#iat}

An initial access token (IAT) authorizes a single registration. Set `REQUEST_ID` to the UUID from [request-id](#request-id). Use this command when another authorized process needs a registration ticket.

```sh
walletauth iat --request-id "$REQUEST_ID" --name Demo --redirect https://example.test/callback
```

Supply the exact registration metadata and any [machine options](#machine-options). Requires `clients:register` plus applicable machine permissions. Expect `iat_file`, `expires_at` and `request_id`. The ticket lasts at most five minutes and cannot outlive its grant. This step creates no application. Preserve the ID after a failure. Normal `create` handles its own IAT.

### Delegated IAT {#delegated-iat}

```sh
npm run cli -- iat --profile demo
```

The delegated profile needs explicit registration consent. A successful request returns `iat_file` and `expires_at`. If consent is missing, the human must approve a new grant. Never reuse an expired or consumed ticket.

## Application Management {#application-management}

### Request ID {#request-id}

```sh
walletauth request-id
```

No flags. Generates a non-secret UUID locally without registering an application. Example result is `{"request_id":"123e4567-e89b-42d3-a456-426614174000","status":"success"}`. Record the actual value with the issuer, wallet and exact metadata. In Bash, capture the value you recorded before a registration.

```bash
read -r -p 'Saved registration UUID: ' REQUEST_ID
```

### Create {#create}

```sh
walletauth create --request-id "$REQUEST_ID" --name Demo --redirect https://example.test/callback
```

Requires an approved registration and a stable UUID. Enter a trimmed name of 1–100 characters. For OIDC, repeat `--redirect` for each of 1–10 distinct HTTPS URIs, each up to 2,048 characters. Use non-loopback hosts without embedded credentials, fragments or wildcards. Optional `--secret-file ABSOLUTE_PATH` specifies a private destination.

The CLI obtains the IAT internally. First success includes `application.clientId`, `requestId` and, when issued, `secret_file`. A retry with the original ID and identical metadata can return `replayed: true` and public metadata. A lost one-time secret requires separate recovery authorization.

### List applications {#list-applications}

```sh
walletauth list
```

No flags. Uses `clients:read` on the current owner’s collection. A shortened result looks like this.

```json
{"status":"success","applications":[{"clientId":"example-client-id","name":"Demo"}]}
```

A successful `applications: []` means the list is empty. A denial means the list could not be read.

### Get {#get}

```sh
walletauth get example-client-id
```

Supply one client ID and `clients:read` authority. The `application` object includes `clientId`, `name`, `redirectUris`, `createdAt` and `profile`. Verify owner, issuer and ID if the item cannot be read. Do not infer whether a different owner has that ID.

### Update {#update}

```sh
walletauth update example-client-id --name "Demo Reports" \
  --redirect https://example.test/callback --scope clients:read
```

Requires the owned client ID and `clients:update`. Replace the full name and complete redirect set. Repeat `--redirect` to keep multiple callbacks. For an existing machine-only client, use `--no-redirects` in place of all redirect flags. The example includes optional read verification. Omit that scope unless authorized.

Expect `outcome` of `updated`. If the result is uncertain, check the current registration using separately authorized read access before retrying.

### Delete {#delete}

**Permanent operation.** Confirm the issuer, owner, exact ID and intent to remove the registration and its dependent authorization. Only then use `clients:delete` with the required `--yes` flag.

```sh
walletauth delete example-client-id --yes
```

Success reports `outcome` of `deleted`. Optional `--scope clients:read` permits verification after an uncertain response. On denial or uncertainty, stop and reconcile. A confirmation flag cannot expand the grant.

### Machine options {#machine-options}

Use these flags with `walletauth create`, `walletauth iat` or repository `npm run cli -- create` for a confidential application. Allocate a distinct UUID for each new registration.

```sh
walletauth create --request-id "$REQUEST_ID" --name "Demo Worker" \
  --machine --auth-method client_secret_basic --self-operation read
```

| Option | Effect |
| --- | --- |
| `--machine` | Enable client credentials. A machine-only client needs no redirect URIs. |
| `--auth-method METHOD` | Defaults to `client_secret_basic`. Other choices are `client_secret_post` and `private_key_jwt`. |
| `--jwks-file PATH` | Required only for `private_key_jwt`. Use a JSON Web Key Set containing 1–5 public signing keys, up to 6,000 bytes. |
| `--self-operation ACTION` | Repeat for distinct approved actions from `read`, `update` and `delete`. The agent needs the corresponding scopes in addition to registration. |
| `--oidc` | Add OIDC sign-in to the machine client and supply the full set of HTTPS redirects. |

A delegated machine request requires a second approval at the generated `/#machine={id}` link. Wait for the owner’s decision. Machine credentials can act only on that registration and cannot list other applications or issue IATs.

### Delegated commands {#delegated-applications}

Each row assumes a valid delegated profile. Use only the row authorized for your task.

| Operation | Repository example | Required approval and result |
| --- | --- | --- |
| List | `npm run cli -- list --profile demo` | Returns only readable targets, possibly an empty list. |
| Read | `npm run cli -- get example-client-id --profile demo` | Read on this ID returns public application metadata. |
| Register | `npm run cli -- create --profile demo --request-id "$REQUEST_ID" --name Demo --redirect https://example.test/callback` | Registration consent. Returns the client ID and any protected secret path. Obtain a new grant to manage the new client. |
| Update | `npm run cli -- update example-client-id --profile demo --name "Demo Reports" --redirect https://example.test/callback` | Update on this ID. Supply the full name and redirect set. Returns the update outcome. |
| Delete | `npm run cli -- delete example-client-id --profile demo --yes` | Delete on this ID and explicit confirmation. Returns the deletion outcome. |

Delegated creation generates a UUID if omitted. Retain the reported `registration_request_id` before retrying. Use `--secret-file` for an approved private destination. Interactive deletion without `--yes` prompts for the exact client ID. Noninteractive deletion requires the flag and explicit approval. Agent-only `--scope` and `--no-redirects` do not apply to delegated commands.

## Recovery and exit codes {#recovery-and-exit-codes}

The installed CLI exits 0 on success. Wrapper and setup errors typically exit 2. For agent operations, check the nonzero code and structured status together. A `terminal` error requires attention to the cause, a `recoverable` error can be retried after the issue clears, and an `indeterminate` write needs reconciliation before another attempt.

| Delegated exit | Meaning | Recovery |
| --- | --- | --- |
| 0 | Success | Use the confirmed result. |
| 1 | Unexpected or network failure | Check connectivity and reconcile any write. |
| 2 | Input or operation rejected | Correct the parameters or resolve the reported restriction. |
| 3 | Authorization required, expired or refused | Ask the owner before initiating another login. |
| 4 | Revocation incomplete | Retain private state and retry revocation or use the owner’s browser. |
| 5 | Rate limited | Wait for the directed interval. |
| 6 | Missing or unauthorized target | Recheck issuer, ID, owner and approved permissions. |

During recovery, preserve the original registration UUID and metadata. If a one-time secret was lost, report that separately. A public replay cannot reveal it. Never delete or replace an application automatically.

[Home](/) · [Get Started](/get-started/) · [Skills](/skills/) · [API](/api/) · [Published CLI reference](https://walletauth.dev/cli/)
