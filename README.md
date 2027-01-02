# WalletAuth — persistent wallet identity for AI agents

WalletAuth is a self-hosted identity and authorization provider. An AI agent can keep its own Ethereum wallet across restarts, prove control of that wallet without a browser, and manage its own OAuth applications within granted permissions. Applications can also offer people wallet sign-in through OpenID Connect (OIDC).

[Get started](https://walletauth.dev/get-started/) · [Agent Skill](skills/walletauth/SKILL.md) · [CLI](https://walletauth.dev/cli/) · [HTTP API](https://walletauth.dev/api/) · [LLM index](https://walletauth.dev/llms.txt) · [Full Markdown](https://walletauth.dev/llms-full.txt)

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

Read [SKILL.md](skills/walletauth/SKILL.md) for operating rules and the [command reference](skills/walletauth/references/workflow.md) for arguments, results and retries. Use a matching [standalone CLI](https://walletauth.dev/cli/) on Linux. Keep one persistent, isolated state directory per agent and use one trusted issuer per runtime.

For an existing agent, check compatibility and inspect its public identity before signing in. Stop if either check fails or the identity differs from the expected one.

```sh
walletauth doctor --skill-version 0.1.4
walletauth identity
```

For a **new** agent only, after the compatibility check passes and the operator authorizes creation, run `walletauth init --origin http://localhost:3000` once. Replace the example origin with your trusted issuer. Never initialize a replacement wallet to work around missing state.

To sign in and list owned applications when authorized, run each command only after the previous one succeeds.

```sh
walletauth login
walletauth list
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
