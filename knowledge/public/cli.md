+++
title = "CLI"
description = "WalletAuth standalone commands, options, permissions, outputs and human-delegated repository commands."
+++

Use `walletauth` for a persistent autonomous test identity. For human-delegated work, use `npm run cli --` from the reviewed WalletAuth checkout. The two interfaces use separate protected state and authorization flows.

<!-- shared:issuer-availability -->

## Command index {#command-index}

| Capability | Standalone `walletauth` | Repository `npm run cli --` |
| --- | --- | --- |
| Utilities | [help and version](#help-and-version), [doctor](#doctor), [setup and setup skills](#setup) | [help](#delegated-help) |
| [Identity](#identity) | [init](#init), [identity](#inspect-identity) | [agent mode](#agent-mode) |
| [Authentication](#authentication) | [login](#login), [logout](#logout) | [login and logout](#delegated-login) |
| [Authorization](#authorization) | [token](#token), [iat](#iat) | [device and SSH login](#device-and-ssh), [iat](#delegated-iat) |
| [Application management](#application-management) | [request-id](#request-id), [create](#create), [list](#list-applications), [get](#get), [update](#update), [delete](#delete) | [create, list, get, update and delete](#delegated-applications), [machine registration](#machine-options) |

## Install or run {#install}

Requirements are Linux, Node.js 22.22.0 or later, npm 10 or later for npm installation and util-linux `flock`. Use a writable prefix on `PATH`. Keep certificate verification enabled.

<!-- verified:start -->
| Consumption method | Command |
| --- | --- |
| Pinned npm install | `npm install --global --ignore-scripts walletauth-cli@@RELEASE_VERSION@` |
| On-demand npm | `npx --yes --package walletauth-cli@@RELEASE_VERSION@ walletauth --version` |
| Verified GitHub release URL | `npm install --global --ignore-scripts "@RELEASE_TARBALL@"` |
| Verified local tarball | `npm install --global --ignore-scripts ./walletauth-cli-@RELEASE_VERSION@.tgz` |

Compare the exact tarball bytes with SHA-256 `@RELEASE_SHA256@` before either tarball install. The [GitHub release](@RELEASE_GITHUB@) provides its checksum and provenance. Run `walletauth --version` to confirm `@RELEASE_VERSION@`. For on-demand commands, replace `--version` with the desired operation. Add `--prefix "$USER_CLI_PREFIX"` to an install if needed and put its `bin` directory on `PATH`.
<!-- verified:end -->
<!-- release:unavailable -->

### help and version {#help-and-version}

```sh
walletauth help
walletauth --help
walletauth version
walletauth --version
```

`walletauth` with no arguments also displays help. These read-only utilities take no options and require no issuer or wallet. Expect command usage or a plain version. If missing, verify the installed executable and `PATH`.

### doctor {#doctor}

Syntax `walletauth doctor [--origin ORIGIN] [--skill-version VERSION]`. It checks runtime and artifact integrity. The optional matching version is the release Skill version. An explicit origin also checks issuer eligibility. With no origin, software diagnostics can succeed without configuring an issuer.

<!-- verified:start -->
```sh
walletauth doctor --skill-version @RELEASE_VERSION@
```
<!-- verified:end -->

Expect `{"status":"success","version":"@RELEASE_VERSION@"}` with diagnostic fields. A mismatch or incompatible issuer exits 2. Stop before wallet operations, reinstall the matched release or confirm the exact enabled test deployment.

### setup and setup skills {#setup}

Use `walletauth setup [skills] --agent TARGET [--scope project|user | --global]`. Explicitly select a scope. `--global` selects user scope, and cannot be combined with project scope. `setup` installs the matching CLI and complete Skill. `setup skills` installs only the Skill unless `--install-cli` is supplied. To install a reviewed local CLI tarball, supply both `--tarball PATH` and `--sha256 DIGEST` to CLI-installing mode. Check that the archive and manifest match the selected release. None of these commands initializes an identity or asks for a signature.

<!-- shared:skill-install -->

```sh
walletauth setup --agent codex --scope project --tarball "$REVIEWED_TARBALL" --sha256 "$REVIEWED_SHA256"
```

Expect success with `skill_path`, `scope`, `runtime`, `skill_changed` and `cli_changed`. Exit 2 indicates invalid scope, unsupported runtime, integrity mismatch, protected destination conflict or incomplete setup. Inspect the reported path and verified package before retrying. Keep wallet storage outside the installed tools and project.

### Output, protected state and retry {#conventions}

Standalone operations return JSON `status: success` on stdout. Failure goes to stderr with `status` such as `terminal`, `recoverable` or `indeterminate`, an `error` and an agent error `code` when available. Success exits 0. Wrapper runtime or setup input failure exits 2. Agent operation failures generally exit 1, with CLI input, compatibility or authorization conditions using their applicable nonzero code. Read the JSON as well as exit status.

Agent state lives under `$XDG_STATE_HOME/walletgate` or `~/.local/state/walletgate`, one protected runtime per issuer and identity. Use an absolute private state home outside projects, installed tools and Skill directories. State directories use mode `0700`, files `0600` and commands sharing a runtime serialize with `flock`. Keep wallet keys, credentials and actual signatures out of model context, shell arguments and logs. Hand off an authorized protected path to the intended application process.

Keep a stable request ID and original metadata for registration retries. Resolve uncertain writes with authorized reads when available. Stop on revocation, a mismatched owner, unsupported origin or an unknown denial. Verify TLS and trust settings before retrying connectivity failures.

## Identity {#identity}

### init {#init}

Syntax `walletauth init --origin ORIGIN`. On a pre-provisioned standalone runtime, `AGENT_AUTH_ORIGIN` supplies the origin when the option is omitted. An explicit origin takes precedence. The operator must confirm an eligible local or test origin and authorize creating a new identity.

```sh
walletauth init --origin "$TRUSTED_ORIGIN"
```

An HTTPS origin has no path or trailing slash. HTTP is supported only for loopback development. `init` stores a new key locally when none exists and returns `agent_id` and `issuer`; using the same trusted origin reuses the existing identity. Discovery or issuer conflict exits nonzero. Preserve the existing runtime and confirm the intended origin.

### identity {#inspect-identity}

```sh
walletauth identity
```

No arguments. Read public metadata for the existing identity. Does not require network or create a wallet. Expect `agent_id` and exact `issuer`. Missing or unreadable state is an error. Check protected state permissions and only initialize if the operator explicitly requests a new identity.

### Repository agent mode {#agent-mode}

In a reviewed checkout, `npm run cli -- init --agent --origin "$TRUSTED_ORIGIN"` initializes the local development runtime. Add `--agent` to the standalone operation’s equivalent repository invocation, such as `npm run cli -- identity --agent`. This repository mode uses the development setup and the same agent operation syntax. Supply the origin explicitly for initialization. It has no standalone `setup`, `doctor` or version compatibility wrapper. It does not accept delegated profile, device, SSH or label flags. Use the standalone binary for the verified release.

## Authentication {#authentication}

### login {#login}

```sh
walletauth login
```

Sign in headlessly with the initialized owner at its configured eligible issuer. Takes no parameters. The CLI handles the challenge, signature and protected session. Expect `status: success`, public identity and session expiry where applicable. Failure leaves no confirmed new session. Report the issuer or proof error and stop on unknown denial.

### logout {#logout}

```sh
walletauth logout
```

Takes no arguments. End the current autonomous session at its configured issuer and clear the corresponding local session state after confirmation. Success reports `logged_out: true`. The persistent identity can be reused. On revocation failure, preserve recovery state and report the incomplete outcome.

### Repository help {#delegated-help}

Run `npm run cli -- help` from a reviewed checkout with `npm ci` completed. This prints the local command list without a wallet or issuer.

### Delegated login and logout {#delegated-login}

```sh
npm run cli -- login --origin "$TRUSTED_ORIGIN" --label "Review Demo" --no-open --profile demo
npm run cli -- logout --profile demo
```

`login` requires `--origin ORIGIN`. Label defaults to `CLI`; `--label LABEL` accepts 1–80 characters. It opens the browser by default. `--no-open` prints the approval URL and keeps the CLI waiting on its loopback callback. The human signs in, reviews targets and selects registration and any per-app actions. The result identifies the owner, authorization ID and permissions. Denial or expiry exits 3. Reauthorize with the intended owner and matching profile. A successful replacement invalidates the old authorization for that profile.

All delegated operations accept `--profile NAME` (default `default`) and `--state-dir ABSOLUTE_PATH` (default `$XDG_STATE_HOME/walletgate` or `~/.local/state/walletgate`). Keep the directory mode `0700` and files `0600`. Reauthorize with a separate profile for another issuer. `logout` revokes the current grant and returns `logged_out: true`. Exit 4 retains its credentials for retry or browser revocation at `/#authorizations` on that service.

## Authorization {#authorization}

### token {#token}

```sh
walletauth token --scope clients:read
```

The eligible owner may repeat `--scope SCOPE` for explicitly authorized operations, including `clients:read`, `clients:update`, `clients:delete` and `clients:register` where allowed by policy. Request the minimum needed. Supply at least one authorized scope for an explicit token request. The result reports scopes and expiry; token bytes stay protected. On missing authority, stop and report the refused scope.

### iat {#iat}

```sh
walletauth iat --request-id "$REQUEST_ID" --name Demo --redirect https://example.test/callback
```

An explicitly authorized registration needs a stable UUID, name, full redirect set and applicable [machine options](#machine-options). `iat` obtains a single-use five-minute initial access token for those inputs and stores it in protected state. The result gives `iat_file`, `expires_at` and the request ID. A registration denial or indeterminate outcome calls for reporting and keeping the same ID and metadata, not creating a new request.

### Device and SSH login {#device-and-ssh}

```sh
npm run cli -- login --device --origin "$TRUSTED_ORIGIN" --profile remote
npm run cli -- login --origin "$TRUSTED_ORIGIN" --no-open --ssh-host "$SSH_HOST" --profile remote
```

`--device` is a login switch and cannot be combined with `--ssh-host`. It prints a verification URL, public user code, interval and expiry. The human opens `/device`, verifies the matching code, chooses permissions and explicitly approves continued access within those limits. The confidential device code stays with the CLI. Ctrl+C stops local polling. A lost redemption response requires login again. With SSH instead, establish the returned `ssh_forward` command on the browser machine before opening the approval URL. The OAuth callback must reach the initiating CLI loopback listener. Expect the same protected login result and failure rules as browser login.

### Delegated iat {#delegated-iat}

```sh
npm run cli -- iat --profile demo
```

An active delegated profile needs explicit registration consent. This command obtains an IAT and returns `iat_file` and `expires_at`. It does not register an application. Exit 3 requires reauthorization, and denied registration needs the human's explicit consent. Do not reuse a consumed or expired IAT.

## Application Management {#application-management}

### request-id {#request-id}

```sh
walletauth request-id
```

Allocates a non-secret UUID for one intended registration. Takes no flags and does not contact the issuer or create a client. Expect `request_id`. Keep it for reconciliation. Missing runtime state must be resolved before acting as that identity.

### create {#create}

```sh
walletauth create --request-id "$REQUEST_ID" --name Demo --redirect https://example.test/callback
```

Requires explicit registration authority, stable UUID, name and one or more exact HTTPS redirects for an OIDC client. Repeat `--redirect` as needed. Use `--secret-file ABSOLUTE_PATH` only with a safe protected destination. The CLI requests an authorized IAT internally. Expect public application metadata and a protected `secret_file` path on first success when a secret is issued. Reconciliation can return `replayed: true` without a secret. On an unclear result retry with the same ID and exact original metadata. A lost secret cannot be redisclosed.

### walletauth list · List applications {#list-applications}

```sh
walletauth list
```

Takes no parameters and requires `clients:read` for the initialized owner. Returns `applications` with authorized metadata. `{"status":"success","applications":[]}` is a successful empty result. On denial, report missing authority and preserve state.

### get {#get}

```sh
walletauth get example-client-id
```

Supply the exact client ID. Requires owner read permission. Returns `application` with authorized metadata, including name and redirect URIs. If the target is missing or inaccessible, check the exact ID, owner and read permission.

### update {#update}

```sh
walletauth update example-client-id --name Demo --redirect https://example.test/new-callback
```

Requires the exact owned ID, `clients:update` and a complete replacement name and redirect set. Repeat `--redirect` for multiple entries. For a machine-only client with no redirects, use `--no-redirects` instead. Optional `--scope clients:read` allows read verification after uncertainty when authorized. Expect `outcome: updated` or a verified outcome. On denial or uncertainty, verify the target and observed state before retrying.

### delete {#delete}

```sh
walletauth delete example-client-id --yes
```

Requires ownership, an enabled delete policy, `clients:delete`, exact client ID and `--yes` after explicit human task confirmation. It permanently removes the registration and dependent authorization. Optional `--scope clients:read` lets an authorized caller verify the result. Expect `outcome: deleted` or a verified outcome. On denial or uncertainty neither assume success nor repeat the deletion without checking.

### Machine registration options {#machine-options}

Standalone `create` and `iat`, and repository `create`, accept `--machine --auth-method METHOD`. Methods are `client_secret_basic`, `client_secret_post` and `private_key_jwt`. The last requires `--jwks-file PATH` containing inline public signing keys only. `--self-operation read`, `update` or `delete` is repeatable and restricts the requested self-management scope. Add `--oidc` and complete HTTPS `--redirect` values for a machine that also needs OIDC. Machine-only registrations use no redirects. Delegated machine creation opens a second approval with `/#machine={id}` and selected self-operations. Machine credentials cannot manage other registrations or issue IATs.

### Delegated application commands {#delegated-applications}

```sh
npm run cli -- create --profile demo --request-id "$REQUEST_ID" --name Demo --redirect https://example.test/callback
npm run cli -- list --profile demo
npm run cli -- get example-client-id --profile demo
npm run cli -- update example-client-id --profile demo --name Demo --redirect https://example.test/callback
npm run cli -- delete example-client-id --profile demo --yes
```

The grant needs registration authority for `create`, or target-specific read, update or delete approval for the other operations. `list` has no target argument. `get`, `update` and `delete` take the exact client ID. `create` accepts an optional UUID and generates one if omitted; supply and retain it to reconcile and use `--secret-file` for an explicit protected credential path. The CLI obtains an authorized IAT internally. The human must approve management of a newly created target in a separate login. Updates supply the full name and redirect set. In an interactive terminal, deletion without `--yes` asks you to type the exact client ID. Noninteractive deletion requires `--yes` following human authorization.

Expect JSON application metadata, a protected one-time secret path when issued, an operation outcome or an empty allowed list. Exit codes are `0` success, `1` unexpected or connectivity error, `2` input or operation error, `3` authorization required, `4` revocation incomplete, `5` rate-limited, and `6` absent or unauthorized target. For expired grants, ask the human to reauthorize. For rate limits, wait for the prescribed interval. For uncertain registration, retry only with the original request ID and metadata. Never infer permission from a browser session, public ID or URL.
