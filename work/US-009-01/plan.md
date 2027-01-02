# Delivery plan — US-009-01

Start from main at `ce40d7c` and reuse the README draft in `75492dc`. The six declared files are README.md, backlog/STORY_MAP.md, backlog/US-009-01.md and plan.md, evidence.md and scope.json under work/US-009-01/. The server, frontend, deterministic CLI, canonical Skill, local adapter, standalone package, website and test code remain unchanged.

## Verification

1. Compare AC-01 and AC-03 with the product contract and US-006. Check identity reuse, permission limits and supported deployments.
2. For AC-02, compare the prompt and commands against the matching Skill, command reference and Get Started guide. Include the empty and mismatched identity cases.
3. For AC-04, resolve local links and check the public guides and indexes. Review the changed paths and run the harness, full verification and scope check.
4. For AC-05, read the current repository settings, apply the metadata below and compare GitHub's response with the desired values. A Git merge cannot publish these fields.

## GitHub About

**Description**

WalletAuth is a self-hosted identity and authorization provider for AI agents. Agents can keep an Ethereum identity across sessions, sign in with SIWE and manage their own OAuth applications on enabled development and test deployments. Supports OAuth 2.0 and OpenID Connect.

**Website** https://walletauth.dev

**Topics** ai-agents, agent-identity, ai-native, authentication, authorization, identity-provider, ethereum, siwe, oauth2, openid-connect, wallet-authentication, agent-skills, self-hosted
