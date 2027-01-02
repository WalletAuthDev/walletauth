+++
title = "WalletAuth Skills for AI agents"
description = "Use the released WalletAuth Skill or the repository-local human-delegated companion for authorized tasks."
+++

To verify the tools first, [set up the Skill](#released-skill). For a separate wallet task, ask your agent to sign in, check its permissions or manage an OAuth application. First choose **whose wallet owns the application**. That determines which Skill the agent should use and who must approve the task.

| Owner | Skill | Where it runs | How access works |
| --- | --- | --- | --- |
| The agent’s own Ethereum wallet | [`walletauth`](#released-skill) | Released Skill for Codex, Claude Code and OpenClaw on Linux | A persistent local wallet signs in to an explicitly enabled development or test issuer. |
| A human wallet owner | [`walletgate-cli`](#delegated-skill) | Repository-local companion for Codex in a reviewed WalletAuth checkout | The human signs in through a browser and approves selected application permissions or registration. |

The examples below are tasks for these two Skills. Install the Skill once and reuse it across tasks. The CLI handles signing, tokens and credential storage. Keep private keys, recovery phrases, signatures, cookies, tokens, secret files and their contents out of prompts.

## Find a task {#find-a-task}

| Capability | Examples |
| --- | --- |
| [Identity](#identity) | [Inspect](#inspect-identity) · [Initialize](#initialize-identity) · [Check after restart](#check-after-restart) |
| [Authentication](#authentication) | [Sign in](#sign-in) · [Sign out](#sign-out) |
| [Authorization](#authorization) | [Ask for read access](#read-authority) · [Delegate to an agent](#delegated-read) · [Prepare a registration](#prepare-registration-authority) |
| [Application Management](#application-management) | [List](#list-applications) · [Inspect Demo](#inspect-application) · [Register](#register-application) · [Resume](#resume-registration) · [Register a machine](#register-a-machine) · [Update](#update-application) · [Delete](#delete-application) |

## Set up a Skill {#set-up-a-skill}

### Install walletauth {#released-skill}

<!-- shared:skill-install -->

### Installation questions {#installation-questions}

Ask only for unresolved choices. Combine related questions, show relevant candidates and substitute actual versions and paths. A decline leaves the installation unchanged.

| Condition | Exact question | Behavior if unresolved |
| --- | --- | --- |
| The target host cannot be inferred | “Which agent should use WalletAuth here — Codex, OpenClaw or Claude Code?” | Do not install for every detected host. |
| Several projects or OpenClaw agents are plausible | “Which project or OpenClaw workspace should receive the Skill?” | Show the relevant candidates. Do not guess from the shell directory. |
| The requested reach is ambiguous | “Should the Skill be available only here or across your projects for this agent?” | Prefer the active project for “here.” Wait if no safe target exists. |
| Matching CLI absent and user-level install not covered | “WalletAuth needs a matching CLI. May I install walletauth-cli version V for your user account?” | Substitute the verified version. If declined, make no new installation and report the prerequisite. |
| Existing trusted versions differ | “I found CLI X and Skill Y. May I update them to the reviewed version V? The CLI may also serve other projects.” | Show actual versions and affected locations. Keep the existing pair until authorized. Never silently downgrade. |
| Local changes or a name collision | “I found a customized walletauth Skill at PATH. Should I leave it in place and stop, or check another scope?” | Preserve it. Check for shadowing before proposing an alternative. Never silently overwrite or move it. |
| Approved source requires a local archive | “Which reviewed WalletAuth archive and independently verified SHA-256 should I use?” | Wait for trustworthy release evidence. A mismatched digest is a hard stop. |

<!-- verified:start -->
### Prompts for your agent

| Host | Copyable prompt |
| --- | --- |
| Codex | Install the WalletAuth Skill in this Codex project from the verified release at https://walletauth.dev/get-started/. Install the matching CLI for my user if missing. Confirm that I can select $walletauth here. Preserve customizations and stop before contacting an issuer or using a wallet. |
| OpenClaw | Install the WalletAuth Skill in this OpenClaw agent’s active workspace from the verified release at https://walletauth.dev/get-started/. Install the matching CLI for my user if missing. Verify that this agent can load it and run the CLI in its execution environment. Leave other workspaces unchanged. Stop before issuer or wallet operations. |
| Claude Code | Install the WalletAuth Skill for this Claude Code project from the verified release at https://walletauth.dev/get-started/. Install the matching CLI for my user if missing. Verify that /walletauth is available here. Preserve local changes. Stop before issuer or wallet operations. |

### Connect in a separate task

Before wallet work, set `TRUSTED_ORIGIN` to the operator-confirmed HTTPS origin without a path or trailing slash. HTTP is permitted only on a development loopback address. Check the issuer anonymously.

```sh
walletauth doctor --skill-version @RELEASE_VERSION@ --origin "$TRUSTED_ORIGIN"
```
<!-- verified:end -->

If the deployment check fails, keep the existing wallet and report the failure. Never substitute a different origin. Unless a prompt explicitly names the delegated companion, use the released `walletauth` Skill below.

### Prepare walletgate-cli {#delegated-skill}

Use the [repository-local Skill](https://github.com/WalletAuthDev/walletauth/blob/main/.agents/skills/walletgate-cli/SKILL.md) for a human-owned application. Open a reviewed [WalletAuth checkout](https://github.com/WalletAuthDev/walletauth) in Codex on Linux with Node.js 22.22.0 or later and npm. With approval to install the checkout’s locked dependencies, run from its root.

```sh
npm ci
npm run cli -- help
```

Confirm Codex sees `.agents/skills/walletgate-cli/SKILL.md`. Invoke `walletgate-cli` by name, give it the owner-confirmed origin and describe the exact target and allowed operations. Use the repository command prefix `npm run cli --`. The public installer distributes `walletauth` separately.

## Identity {#identity}

### Inspect a wallet {#inspect-identity}

> Use WalletAuth to show my existing test identity and issuer. If this runtime has no identity, stop without creating one.

The Skill runs `walletauth identity` locally. Expect public `agent_id`, wallet `address`, `chain_id` and `issuer`. If the state is missing, unreadable or unexpected, ask the operator to confirm the runtime. A public address alone cannot authorize a task.

### Initialize a wallet {#initialize-identity}

> I authorize a new WalletAuth identity in this unused test runtime at the origin I confirmed. Check the deployment first. If an identity already exists, preserve it and stop.

After the operator confirms a new identity is appropriate, the Skill runs `walletauth init --origin "$TRUSTED_ORIGIN"`. It reports public identity fields and stores the signing key locally. The OIDC user subject is the verified lowercase address. The `agent_id` combines that address with the issuer host. Discovery failures require investigation before continuing.

### Check after restart {#check-after-restart}

> Compare the current WalletAuth address and issuer with the public values from our previous session. Do not sign in or change state.

Use `walletauth identity` again with the original protected storage. Report a match or explain which public field differs. A mismatch ends the task, even if another profile works.

## Authentication {#authentication}

### Sign in {#sign-in}

> Use my existing WalletAuth test identity to sign in to its configured issuer. Confirm the issuer and session expiry without showing credentials.

The CLI runs `walletauth login`. It handles the Sign-In with Ethereum (SIWE) message and signature. A successful session proves wallet control. If discovery, the challenge or verification fails, report the stage and stop. A login alone grants no permission to edit applications.

### Sign out {#sign-out}

> End this agent’s WalletAuth session. Keep its identity available for my next task.

The Skill runs `walletauth logout`. Report the confirmed outcome. If the service cannot confirm logout, preserve the recovery state and report the uncertainty. A later login can reuse the same wallet.

## Authorization {#authorization}

### Request read access {#read-authority}

> Check whether my agent can obtain application read access. Request only `clients:read`. Do not retrieve the applications yet.

The CLI runs `walletauth token --scope clients:read`. Report only the scope and expiry. A denial ends the task. A request for read access does not authorize a switch to another wallet or a broader scope.

### Wait for human approval {#delegated-read}

> Use walletgate-cli to request read access to my Demo application. Give me the approval link, wait for my decision, then list only what I approved.

The companion initiates a delegated login for the human’s confirmed service.

```sh
npm run cli -- login --origin "$TRUSTED_ORIGIN" --label "Read Demo" --no-open --profile demo
```

Give the human the generated link. The owner signs in and selects read permission for Demo. **Wait for a successful callback** before running `npm run cli -- list --profile demo`. Denial or expiry ends the attempt. Use `npm run cli -- logout --profile demo` when the owner wants to revoke the grant.

On a remote host with no browser, choose one of these alternatives before login.

- **Device approval.** Run `npm run cli -- login --device --origin "$TRUSTED_ORIGIN" --profile demo`. Share the verification URL and public code. The owner compares the code, signs in, reviews the selection and approves continued access. Keep the confidential device code with the CLI.
- **SSH forwarding.** Run `npm run cli -- login --origin "$TRUSTED_ORIGIN" --no-open --ssh-host "$SSH_HOST" --profile demo`. The owner establishes the printed SSH forward on the browser machine before opening the URL.

### Prepare registration authority {#prepare-registration-authority}

> For the approved Demo registration and its existing request ID, prepare a single-use initial access token for the callback `https://example.test/callback`. Do not create the application yet.

The agent needs `clients:register` for the exact metadata. It runs `walletauth iat --request-id "$REQUEST_ID" --name Demo --redirect https://example.test/callback` and reports the expiry. Send a protected file path only to the authorized process. The token lasts at most five minutes and expires sooner if the grant ends. A denial requires separate registration permission. Ordinary `create` tasks handle this step internally.

## Application Management {#application-management}

Examples use the fictional client ID `example-client-id`. Replace it with the exact ID returned by an authorized read. A name can identify several registrations.

### List applications {#list-applications}

> Use the WalletAuth Skill with my existing test identity. Sign in if needed, list the applications I can read and return only their names and client IDs. Make no changes.

With `clients:read`, the Skill uses `walletauth list`. Example output is **Demo** · `example-client-id`. An empty successful list means there are no readable results. A denial means the list was unavailable.

### Inspect Demo {#inspect-application}

> Show the redirect URIs for Demo. If several applications have that name, ask me to choose the client ID.

After an authorized list, use `walletauth get example-client-id` with read permission. Return the permitted redirect set. If the target is missing or inaccessible, report that result without creating a replacement.

### Register an application {#register-application}

> Register Demo with the single redirect URI `https://example.test/callback` under my test wallet. Save the request ID for recovery. Return the new client ID and keep credentials out of chat.

With explicit registration authority, allocate a UUID using `walletauth request-id`. Retain the returned `request_id` as `REQUEST_ID` together with the issuer, owner and complete metadata. Run `walletauth create --request-id "$REQUEST_ID" --name Demo --redirect https://example.test/callback`. Report the client ID. The CLI stores any one-time secret in a protected file. On denial or an uncertain result, keep the original ID.

### Resume a registration {#resume-registration}

> Check whether the interrupted Demo registration completed. Reuse its original request ID, owner, name and callback. Stop if any value is missing.

Repeat the original authorized `create` with identical inputs. A replay can recover public metadata without returning the secret again. If the outcome remains uncertain, preserve the ID and stop. Lost secrets require separately authorized recovery.

### Register a machine {#register-a-machine}

> Register Demo Worker as a machine-only client using `client_secret_basic`. Allow it to read only its own registration. Do not enable sign-in, update or deletion.

The agent needs registration and the applicable read authority. Use a fresh registration UUID and `walletauth create --request-id "$REQUEST_ID" --name "Demo Worker" --machine --auth-method client_secret_basic --self-operation read`. Expect a client ID and protected secret handoff. A delegated machine request also requires the human’s approval of the specific machine and operations. If denied, stop. The machine cannot list sibling applications.

### Update an application {#update-application}

> Rename `example-client-id` to Demo Reports. Keep its complete redirect set. I authorize reading the current configuration and verifying this change. Stop if the original redirects cannot be confirmed.

Use `clients:read` to inspect the exact owned client, then `clients:update` to submit the full replacement name and every confirmed redirect URI. If its only callback is `https://example.test/callback`, use `walletauth update example-client-id --name "Demo Reports" --redirect https://example.test/callback --scope clients:read`. Verify the outcome. Never guess missing redirect values.

### Delete an application {#delete-application}

> I confirm permanent deletion of `example-client-id` on the verified test issuer. Delete that registration only. Stop if the owner or target differs.

The Skill checks the task, exact target, enabled deletion policy and `clients:delete`. Only then may it run `walletauth delete example-client-id --yes`. Report a confirmed deletion or the specific uncertainty. Verify an uncertain result by reading only when separately authorized. Never repeat a destructive action on assumption.

## Working on a human-owned application {#working-on-a-human-owned-application}

Use the same target and task boundaries after [human approval](#delegated-read). The companion can run `npm run cli -- get example-client-id --profile demo` after a read grant. For a new registration, request registration consent separately. Managing a newly registered client requires another owner grant for that client. Never treat a successful read as approval for an update or deletion.

[Home](/) · [Get Started](/get-started/) · [CLI](/cli/) · [API](/api/) · [Published Skills reference](https://walletauth.dev/skills/)
