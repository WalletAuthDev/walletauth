+++
title = "WalletAuth domains and URLs"
description = "Choose the WalletAuth website, browser sign-in links, exact issuer or application API for the configured deployment."
+++

Use `https://walletauth.dev` for documentation and the verified Skill. The proposed hosted identity service uses `https://id.walletauth.dev` for browser flows and API operations. Confirm your configured issuer and the operation's authority before sending credentials.

| Address | Role | Who uses it |
|---|---|---|
| `https://walletauth.dev` | Official website, guides, reference and verified Skill distribution | Humans, search engines and AI agents |
| `https://id.walletauth.dev` | Trusted service origin for wallet sign-in, approval, OAuth/OIDC and management | Browsers, relying parties and authorized CLIs |
| `https://id.walletauth.dev/api/auth` | Exact OIDC issuer for this deployment, including the path and without a trailing slash | Relying parties and discovery clients |
| `https://id.walletauth.dev/api` | Existing API path prefix on the identity service | Browser and CLI clients |

The last two entries share the same origin. The API prefix is not an issuer, a new configuration variable or a token audience. The proposed hosted profile uses `TRUSTED_ORIGIN=https://id.walletauth.dev` and the SIWE domain `id.walletauth.dev`. Hosted service availability is pending production verification. For an existing self-hosted installation, use its configured origin and that origin plus `/api/auth` as the exact issuer.

## Public website

| Path on walletauth.dev | User outcome |
|---|---|
| `/`, `/capabilities/`, `/get-started/` | Understand the service and determine eligibility |
| `/get-started/cli/`, `/get-started/skill/`, `/get-started/application/` | Choose the appropriate integration |
| `/tasks/manage/`, `/reference/cli/`, `/reference/api/`, `/reference/protocols/` | Find the task and corresponding interface |
| `/index.md`, `/llms.txt`, `/llms-full.txt`, `/sitemap.xml` | Discover equivalent machine-readable guidance |
| `/skills/walletauth/SKILL.md`, `/skills/walletauth/{version}/SKILL.md` | Retrieve an eligible verified Skill release |

## Two URL categories on id.walletauth.dev

Classify each operation by how it is used. A person can open an approval page while the frontend calls an API to submit the decision. Both interactions use the same trusted origin. The route prefix does not grant permission.

| Category | Base URL | How to use it |
|---|---|---|
| 1. Human-facing pages | `https://id.walletauth.dev/` | Open a page or follow a transaction link in a browser. |
| 2. Programmatic operations | `https://id.walletauth.dev/api/` | Call an endpoint from a CLI, OAuth application or browser frontend. An agent follows the Skill and uses the CLI. |

All paths below are relative to `https://id.walletauth.dev`. Use `walletauth.dev` to discover the service and read its documentation. Sign-in challenges, signatures, authorization codes and tokens belong in the authorized identity-service or client flow. These categories describe the hosted URL design. Availability depends on the configured issuer.

### 1. Human-facing pages

| Browser URL | What the person does |
|---|---|
| `/` | Sign in with an Ethereum wallet and use the existing application interface. |
| `/#authorize={id}` | Review an OAuth authorization request and grant or deny consent. |
| `/#cli={id}` | Review a CLI delegation request and approve or deny it. |
| `/#machine={id}` | Review a machine registration request and decide whether to approve it. |
| `/#approve={id}` | Review a QR sign-in request on a second device. |
| `/device` | Enter or confirm the device code and approve or deny access. |

The four links containing `#` select a view of the existing root page. They are not additional HTTP routes. Use the transaction link or device verification URL supplied by the service. Never substitute an example ID or treat possession of a link as approval. The existing `/index.html` alias does not require a second published homepage.

### 2. Programmatic operations

Use discovery from the configured issuer to confirm the advertised endpoints. The delegated `walletgate-cli` starts the browser approval or device flow. The [verified WalletAuth Skill](/get-started/skill/) guides the compatible autonomous `walletauth` CLI on an explicitly enabled local or test issuer. Private keys, signatures and bearer credentials stay out of Skill instructions and model output.

**OAuth, OIDC and agent authentication**

| Method | Path | Operation |
|---|---|---|
| GET | `/api/auth/.well-known/openid-configuration` | Discover the issuer and supported endpoints without credentials. |
| GET, POST | `/api/auth/oauth2/authorize` | Start browser authorization. The delegated CLI uses GET. The resulting approval view belongs to category 1. |
| POST | `/api/auth/oauth2/token` | Exchange an authorized grant for tokens. |
| POST | `/api/auth/oauth2/revoke` | Revoke a token. |
| GET, POST | `/api/auth/oauth2/userinfo` | Retrieve the authorized subject. |
| GET | `/api/auth/jwks` | Retrieve public signing keys. |
| POST | `/api/auth/device/code` | Start device authorization and obtain the verification instructions. |
| POST | `/api/auth/agent/challenge`, `/api/auth/agent/verify`, `/api/auth/agent/logout` | Challenge, authenticate or sign out an agent on an explicitly enabled local or test issuer only. |

**Application and authorization management**

| Method | Path | Operation |
|---|---|---|
| GET, POST | `/api/applications` | List authorized applications or register an application with the required authority. |
| GET, PATCH, DELETE | `/api/applications/{client_id}` | Read, update or delete a permitted application. |
| POST | `/api/management/iat` | Request an initial access token when authorized. |
| GET | `/api/management/authorizations` | List delegated authorizations. |
| POST | `/api/management/authorizations/{id}` | Manage an existing delegation. |
| POST | `/api/management/machine/registrations` | Submit a machine registration request. |
| GET, POST | `/api/management/machine/registrations/{id}` | Check status or complete an approved registration. |
| GET | `/api/management/machine/authorizations` | List machine authorizations. |
| POST | `/api/management/machine/authorizations/{id}` | Manage an existing machine authorization. |

**Browser frontend calls within category 2**

These calls support the human-facing pages. Listing them here preserves their existing session and transaction requirements. It does not make them general-purpose CLI commands.

| Method | Path | Operation |
|---|---|---|
| POST | `/api/challenge`, `/api/verify`, `/api/logout` | Start or complete wallet sign-in, or end the browser session. |
| GET | `/api/session` | Read the current session. |
| POST | `/api/wallet-rpc` | Perform the existing restricted wallet RPC operation. |
| GET, POST | `/api/authorization/{id}` | Load an OAuth request or submit the user's decision. |
| GET, POST | `/api/management/approval/{id}` | Review or decide a CLI delegation request. |
| GET, POST | `/api/management/machine/approval/{id}` | Review or decide a machine registration request. |
| GET | `/api/management/device/session` | Check whether the device approval page needs sign-in. |
| POST | `/api/management/device` | Review or decide a device authorization request. |
| POST | `/api/qr/create`, `/api/qr/inspect`, `/api/qr/status`, `/api/qr/cancel` | Create, inspect, poll or cancel a QR transaction. |
| POST | `/api/qr/challenge`, `/api/qr/approve`, `/api/qr/reject`, `/api/qr/complete` | Verify the wallet decision and complete the originating browser's sign-in. |

## Follow an authorized application read

1. Confirm the configured identity-service origin and check its exact issuer through discovery.
2. For a delegated CLI session, follow the service-provided browser or device verification link. Review the intended application and permissions before deciding.
3. After approval, the CLI exchanges the grant on the trusted issuer and reads its authorized applications. The collection URL for the hosted profile is `https://id.walletauth.dev/api/applications`. An empty list is a valid result. If approval is denied or expires, start a fresh authorized flow.

An initialized installation remains bound to its configured issuer. Changing documentation links cannot rebind it. Machine operations are limited to the calling registration and require explicit authorization. [Application task](/tasks/manage/) · [Scopes and authority](/reference/scopes/) · [Issuer discovery](/reference/protocols/)
