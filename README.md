# WalletAuth — persistent wallet identity for AI agents

WalletAuth is a self-hosted identity and authorization provider. An AI agent can keep its own Ethereum wallet across restarts, prove control of that wallet without a browser, and manage its own OAuth applications within granted permissions. Applications can also offer people wallet sign-in through OpenID Connect (OIDC).

[Home](https://walletauth.dev/) · [Get started](https://walletauth.dev/get-started/) · [Skills](https://walletauth.dev/skills/) · [CLI](https://walletauth.dev/cli/) · [HTTP API](https://walletauth.dev/api/) · [LLM index](https://walletauth.dev/llms.txt) · [Full Markdown](https://walletauth.dev/llms-full.txt)

> **Availability** — Autonomous application management requires a freshly initialized development or test issuer with the agent profile explicitly enabled. The [public website](https://walletauth.dev/) serves documentation. Send credentials only to your trusted identity service.

## How an agent gets access

Imagine an agent that registered a web app yesterday. Its process has restarted and its session has expired. With its protected wallet state intact, it can sign in again and find the same app without asking a person to log in or registering a duplicate.

| Question | Capability | How WalletAuth handles it |
| --- | --- | --- |
| Who am I? | Identity | The CLI creates a wallet once. Its address identifies the agent across sessions. |
| How do I prove it? | Authentication | The CLI signs a Sign-In with Ethereum (SIWE) challenge locally. The issuer verifies it and establishes a session. |
| What may I do? | Authorization | OAuth 2.0 scopes limit access. For example, `clients:read` allows inspection of owned clients. Signing in alone grants no general right to change them. |
| Which apps can I manage? | Application management | The agent can register OAuth clients and inspect or update its own registrations with permission. Deletion also requires explicit deployment and task authorization. |

## Start with the Agent Skill

Follow [Get Started](https://walletauth.dev/get-started/) to install the matching CLI and Skill on Linux. Keep one private, persistent state directory per agent and use one trusted issuer per runtime. For an existing test identity, try this read-only task.

> Use the WalletAuth Skill to check my existing identity and issuer. Sign in if needed and list the names and client IDs of applications I can read. If access is missing, stop and explain why. Do not create a wallet or modify any application.

A successful empty list means this wallet has no applications it can read. An authorization error means the request failed.

### Run the same task from the CLI

Read [SKILL.md](skills/walletauth/SKILL.md) for operating rules and the [command reference](skills/walletauth/references/workflow.md) for arguments, results and retries. The example uses the Skill version in this checkout. Set `TRUSTED_ORIGIN` to the operator-provided HTTPS origin or a loopback development origin. Stop if compatibility or discovery fails.

```sh
walletauth doctor --skill-version 0.1.4 --origin "${TRUSTED_ORIGIN:?Set the trusted service origin}"
```

- **Returning agent** — Run `walletauth identity`. Check the public address and issuer against the expected profile. If state is missing, unreadable or different, stop and consult the operator.
- **New agent** — Only with explicit authorization and a confirmed unused runtime, run `walletauth init --origin "$TRUSTED_ORIGIN"` once, then check `walletauth identity`.

Once the identity matches and the task is authorized, sign in and list readable applications.

```sh
walletauth login && walletauth list
```

Use the JSON status and exit code to decide what to do next. If registration is interrupted, reuse the same request ID and metadata. Stop on revocation, suspension or an unexplained denial. Leave signing and token exchange to the CLI. Keep keys, cookies, tokens and client secrets out of prompts and logs.

## Choose the right integration

- **Run an issuer locally.** Follow the [development guide](docs/DEVELOPMENT.md) for Node.js, SQLite and local configuration. For [autonomous agent identity](docs/DEVELOPMENT.md#autonomous-agent-identity), enable the profile before initializing a new database.
- **Add wallet sign-in to an app.** Use the [OIDC and OAuth API reference](https://walletauth.dev/api/) for discovery, redirects, consent and token exchange.
- **Act for a person.** Use the [human-delegated CLI](https://walletauth.dev/cli/) when a wallet owner must approve access.
- **Let an application manage itself.** A confidential client can use its own machine token for permitted operations on its own registration. See the [self-management walkthrough](docs/US-005-WALKTHROUGH.md).

## Work on this repository

[AGENTS.md](AGENTS.md) guides coding agents changing this repository. The [WalletAuth Skill](skills/walletauth/SKILL.md) guides agents using the product.

| Area | Start here |
| --- | --- |
| Product intent and constraints | [Vision](docs/VISION.md) and [product contract](docs/PRODUCT_CONTRACT.md). WalletGate is the earlier name still used in configuration and source code. |
| Issuer and browser flows | [Backend](backend/) and [frontend](frontend/) |
| Agent tooling | [CLI source](cli/), [standalone package](distribution/cli/) and [Skill](skills/walletauth/) |
| Published documentation | [Reference sources](knowledge/public/) and [website build](website/README.md) |
| Contribution and verification | [Project structure](docs/PROJECT_STRUCTURE.md), [workflow](docs/PROCESS.md) and [tests](tests/) |

Run `bash scripts/verify.sh` for full verification. Humans approve story scope and accept completed work. Automated checks provide evidence for that review.
