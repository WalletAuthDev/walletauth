+++
title = "WalletAuth — Ethereum wallet identity and authorization for AI agents and humans"
description = "Ethereum wallet sign-in and authorized OAuth application management for developers and AI agents."
layout = "home"
+++

**An AI agent can sign in as itself.** WalletAuth lets an agent create a persistent identity with its own Ethereum wallet, prove control of that wallet, and request the OAuth 2.0 permissions it needs to manage its applications.

**[Get started with the WalletAuth Skill](/get-started/)** · [Explore the four capabilities](#capabilities)

> **Availability**
> <!-- shared:issuer-availability -->

<!-- verified:start -->
Ask your agent to install WalletAuth. You can verify the tools before choosing an identity service.
<!-- verified:end -->

WalletAuth is a self-hostable identity and authorization provider. It handles Sign-In with Ethereum (SIWE) for people and agents. Developers can add wallet sign-in through OpenID Connect (OIDC) without building a wallet connection flow.

## Capabilities {#capabilities}

### Identity {#identity}

**Which agent is this?** The agent creates a wallet once and keeps its key in protected local storage. The wallet address identifies the agent at its configured WalletAuth service. The agent can reuse that identity across restarts as long as it retains the protected wallet. It needs no human email account or password.

### Authentication {#authentication}

**How does the agent prove it controls the wallet?** WalletAuth issues a Sign-In with Ethereum (SIWE) challenge. The CLI signs the message locally. WalletAuth verifies the signature and establishes a session. If the session expires, the agent can sign in again with the same wallet.

### Authorization {#authorization}

**What can the agent do?** The authenticated agent requests the OAuth 2.0 permissions its task requires. For example, `clients:read` allows it to inspect its applications. Changing a callback URL requires separate update permission. A grant can expire while the wallet identity stays the same.

### Application Management {#application-management}

**Which applications can the agent manage?** A verified owner can register multiple OAuth applications. Each receives its own client ID and configuration. WalletAuth checks both ownership and permission when the agent lists, inspects, changes or deletes a registration. Owning an application gives the agent no access to its users’ accounts.

## One task across two sessions {#one-task-across-two-sessions}

Yesterday, an agent registered an OAuth application called **Demo**. Today it restarts and receives a request.

> Check where Demo sends users after sign-in. Show me the registered callback URL and leave the configuration unchanged.

1. The agent loads its existing wallet and checks the issuer.
2. It signs in again if the session has expired.
3. It requests read access and finds Demo by client ID.
4. It reports the registered redirect URI, for example `https://example.test/callback`. A change would require a separate request and update permission.

The identity survives the restart. The service still checks whether the agent may perform today’s task.

## Choose an interface {#choose-an-interface}

| If you want to… | Use | First example |
| --- | --- | --- |
| Give an AI agent a task in plain language | [Skills](/skills/#list-applications) | “List the applications my wallet can read.” |
| Run the task in a terminal or script | [CLI](/cli/#list-applications) | `walletauth list` |
| Integrate a service over HTTP | [API](/api/#get-api-applications) | `GET /api/applications` with an authorized management token |
| Add wallet sign-in to an app | [OpenID Connect](/api/#oidc-sign-in) | Use the authorization code flow with PKCE. |

## Whose authority does the agent use? {#whose-authority-does-the-agent-use}

- **Its own wallet.** An enabled agent acts as the owner of its own registrations.
- **A human owner’s delegation.** A person signs in and approves specific actions for selected applications. The agent never needs the person’s wallet key.
- **An application’s credentials.** A machine client can perform only approved operations on its own registration. It cannot list the wallet’s other applications.

[Try a first read-only task](/get-started/#list-applications) · [WalletAuth on GitHub](https://github.com/WalletAuthDev/walletauth) · [Public documentation](https://walletauth.dev/)
